'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { Badge } from '@/components/ui/badge';
import { paymentSettingsApi, vendorApi } from '@/lib/api-client';
import { ArrowLeft, Bell, Shield, Users, Loader2, X, Plus, CheckCircle, Mail, Building2 } from 'lucide-react';
import Link from 'next/link';

const PAYMENT_METHODS = [
    { value: 'Cash', label: 'Cash', description: 'Manual payment - needs approval' },
    { value: 'Cheque', label: 'Cheque', description: 'Manual payment - needs approval' },
    { value: 'BankTransfer', label: 'Bank Transfer', description: 'Razorpay payment link' },
    { value: 'UPI', label: 'UPI', description: 'Razorpay payment link' }
];

export default function PaymentSettingsPage() {
    const { user } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Notification Settings
    const [settings, setSettings] = useState({
        emailOnSuccess: true,
        emailOnFailure: true,
        emailRecipients: [] as string[],
        notifyVendorOnSuccess: true,
        notifyVendorOnFailure: true,
        companyEmail: null as string | null
    });
    const [newEmail, setNewEmail] = useState('');

    // Vendor Restrictions
    const [vendors, setVendors] = useState<any[]>([]);
    const [selectedVendor, setSelectedVendor] = useState<any>(null);
    const [restrictions, setRestrictions] = useState({
        allowedMethods: [] as string[],
        maxPaymentAmount: null as number | null,
        requireApprovalAbove: null as number | null,
        notes: ''
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);

            // Fetch settings
            try {
                const settingsRes = await paymentSettingsApi.getSettings();
                if (settingsRes.data?.settings?.notifications) {
                    setSettings(settingsRes.data.settings.notifications);
                }
            } catch (e) {
                // Settings endpoint may not be available - use defaults silently
            }

            // Fetch vendors with restrictions
            try {
                const vendorsRes = await paymentSettingsApi.getAllVendorRestrictions();
                setVendors(vendorsRes.data?.vendors || []);
            } catch (e: any) {
                console.error('Vendor restrictions fetch error:', e);
                toast({
                    title: 'Error fetching vendors',
                    description: e.response?.data?.message || 'Failed to load vendor list',
                    variant: 'destructive'
                });
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    // Save notification settings
    const saveSettings = async () => {
        try {
            setSaving(true);
            await paymentSettingsApi.updateSettings(settings);
            toast({ title: 'Saved', description: 'Notification settings updated successfully' });
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to save settings', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    // Add email recipient
    const addEmail = () => {
        if (!newEmail || !newEmail.includes('@')) return;
        if (settings.emailRecipients.includes(newEmail)) return;
        setSettings(prev => ({
            ...prev,
            emailRecipients: [...prev.emailRecipients, newEmail]
        }));
        setNewEmail('');
    };

    // Remove email recipient
    const removeEmail = (email: string) => {
        setSettings(prev => ({
            ...prev,
            emailRecipients: prev.emailRecipients.filter(e => e !== email)
        }));
    };

    // Select vendor to edit restrictions
    const selectVendor = async (vendor: any) => {
        setSelectedVendor(vendor);
        setRestrictions(vendor.restrictions || {
            allowedMethods: [],
            maxPaymentAmount: null,
            requireApprovalAbove: null,
            notes: ''
        });
    };

    // Toggle payment method
    const toggleMethod = (method: string) => {
        setRestrictions(prev => ({
            ...prev,
            allowedMethods: prev.allowedMethods.includes(method)
                ? prev.allowedMethods.filter(m => m !== method)
                : [...prev.allowedMethods, method]
        }));
    };

    // Save vendor restrictions
    const saveRestrictions = async () => {
        if (!selectedVendor) return;
        try {
            setSaving(true);
            await paymentSettingsApi.updateVendorRestrictions(selectedVendor.id, restrictions);
            toast({ title: 'Saved', description: `Restrictions updated for ${selectedVendor.name}` });

            // Refresh vendors list
            const vendorsRes = await paymentSettingsApi.getAllVendorRestrictions();
            setVendors(vendorsRes.data?.vendors || []);
            setSelectedVendor(null);
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to save restrictions', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen">
                <Sidebar />
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
                </div>
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
            <Sidebar />
            <div className="flex-1 overflow-auto">
                <div className="p-8">
                    {/* Header */}
                    <div className="flex items-center gap-4 mb-8">
                        <Link href="/payments">
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Payment Settings
                            </h1>
                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Configure notifications and vendor payment restrictions
                            </p>
                        </div>
                    </div>

                    <Tabs defaultValue="notifications" className="space-y-6">
                        <TabsList className="grid w-full max-w-md grid-cols-2">
                            <TabsTrigger value="notifications" className="flex items-center gap-2">
                                <Bell className="w-4 h-4" /> Notifications
                            </TabsTrigger>
                            <TabsTrigger value="restrictions" className="flex items-center gap-2">
                                <Shield className="w-4 h-4" /> Vendor Restrictions
                            </TabsTrigger>
                        </TabsList>

                        {/* Notifications Tab */}
                        <TabsContent value="notifications" className="space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Mail className="w-5 h-5" />
                                        Email Notifications
                                    </CardTitle>
                                    <CardDescription>
                                        Configure when to send email notifications for vendor payments
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    {/* Admin Notifications */}
                                    <div className="space-y-4">
                                        <h4 className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                            Admin Notifications
                                        </h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="flex items-center justify-between p-3 rounded-lg border">
                                                <div>
                                                    <p className="font-medium">On Payment Success</p>
                                                    <p className="text-sm text-gray-500">Email when payment is completed</p>
                                                </div>
                                                <Switch
                                                    checked={settings.emailOnSuccess}
                                                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, emailOnSuccess: checked }))}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between p-3 rounded-lg border">
                                                <div>
                                                    <p className="font-medium">On Payment Failure</p>
                                                    <p className="text-sm text-gray-500">Email when payment fails</p>
                                                </div>
                                                <Switch
                                                    checked={settings.emailOnFailure}
                                                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, emailOnFailure: checked }))}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Email Recipients */}
                                    <div className="space-y-3">
                                        <Label>Email Recipients</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                placeholder="accounts@company.com"
                                                value={newEmail}
                                                onChange={(e) => setNewEmail(e.target.value)}
                                                onKeyPress={(e) => e.key === 'Enter' && addEmail()}
                                            />
                                            <Button onClick={addEmail} size="icon">
                                                <Plus className="w-4 h-4" />
                                            </Button>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {settings.emailRecipients.map((email) => (
                                                <Badge key={email} variant="secondary" className="flex items-center gap-1 px-3 py-1">
                                                    {email}
                                                    <button onClick={() => removeEmail(email)} className="ml-1 hover:text-red-500">
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </Badge>
                                            ))}
                                            {settings.emailRecipients.length === 0 && (
                                                <p className="text-sm text-gray-500">
                                                    No recipients added. Notifications will go to company admin
                                                    {settings.companyEmail && <span className="font-semibold text-emerald-600"> ({settings.companyEmail})</span>}.
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="border-t pt-4" />

                                    {/* Vendor Notifications */}
                                    <div className="space-y-4">
                                        <h4 className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                            Vendor Notifications
                                        </h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="flex items-center justify-between p-3 rounded-lg border">
                                                <div>
                                                    <p className="font-medium">On Payment Success</p>
                                                    <p className="text-sm text-gray-500">Notify vendor when paid</p>
                                                </div>
                                                <Switch
                                                    checked={settings.notifyVendorOnSuccess}
                                                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, notifyVendorOnSuccess: checked }))}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between p-3 rounded-lg border">
                                                <div>
                                                    <p className="font-medium">On Payment Failure</p>
                                                    <p className="text-sm text-gray-500">Notify vendor if payment fails</p>
                                                </div>
                                                <Switch
                                                    checked={settings.notifyVendorOnFailure}
                                                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, notifyVendorOnFailure: checked }))}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-end pt-4">
                                        <Button onClick={saveSettings} disabled={saving}>
                                            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                                            Save Settings
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Vendor Restrictions Tab */}
                        <TabsContent value="restrictions" className="space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                                {/* Vendors List */}
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <Users className="w-5 h-5" />
                                            Vendors
                                        </CardTitle>
                                        <CardDescription>
                                            Select a vendor to configure payment restrictions
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-2 max-h-[500px] overflow-auto">
                                            {vendors.map((vendor) => {
                                                const hasRestrictions = vendor.restrictions?.allowedMethods?.length > 0 ||
                                                    vendor.restrictions?.maxPaymentAmount ||
                                                    vendor.restrictions?.requireApprovalAbove;
                                                return (
                                                    <div
                                                        key={vendor.id}
                                                        className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${selectedVendor?.id === vendor.id
                                                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                                                            : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                                                            }`}
                                                        onClick={() => selectVendor(vendor)}
                                                    >
                                                        <div>
                                                            <p className="font-medium">{vendor.name}</p>
                                                            <p className="text-sm text-gray-500">{vendor.vendorCode}</p>
                                                        </div>
                                                        {hasRestrictions && (
                                                            <Badge variant="outline" className="text-amber-600 border-amber-300">
                                                                Restricted
                                                            </Badge>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {vendors.length === 0 && (
                                                <p className="text-center text-gray-500 py-8">No vendors found</p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Restrictions Editor */}
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <Shield className="w-5 h-5" />
                                            {selectedVendor ? `Restrictions: ${selectedVendor.name}` : 'Select a Vendor'}
                                        </CardTitle>
                                        <CardDescription>
                                            Configure payment method limits and approval thresholds
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        {selectedVendor ? (
                                            <div className="space-y-6">
                                                {/* Allowed Methods */}
                                                <div className="space-y-3">
                                                    <Label>Allowed Payment Methods</Label>
                                                    <p className="text-xs text-gray-500">Leave empty to allow all methods</p>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {PAYMENT_METHODS.map((method) => (
                                                            <div
                                                                key={method.value}
                                                                className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${restrictions.allowedMethods.includes(method.value)
                                                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                                                                    : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                                                                    }`}
                                                                onClick={() => toggleMethod(method.value)}
                                                            >
                                                                {restrictions.allowedMethods.includes(method.value) ? (
                                                                    <CheckCircle className="w-4 h-4 text-emerald-500" />
                                                                ) : (
                                                                    <div className="w-4 h-4 rounded-full border-2" />
                                                                )}
                                                                <div>
                                                                    <p className="font-medium text-sm">{method.label}</p>
                                                                    <p className="text-xs text-gray-500">{method.description}</p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>

                                                {/* Amount Limits */}
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label>Max Payment Amount (₹)</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            placeholder="No limit"
                                                            value={restrictions.maxPaymentAmount || ''}
                                                            onChange={(e) => setRestrictions(prev => ({
                                                                ...prev,
                                                                maxPaymentAmount: e.target.value ? Number(e.target.value) : null
                                                            }))}
                                                        />
                                                        <p className="text-xs text-gray-500">Maximum per payment</p>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Approval Required Above (₹)</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            placeholder="No threshold"
                                                            value={restrictions.requireApprovalAbove || ''}
                                                            onChange={(e) => setRestrictions(prev => ({
                                                                ...prev,
                                                                requireApprovalAbove: e.target.value ? Number(e.target.value) : null
                                                            }))}
                                                        />
                                                        <p className="text-xs text-gray-500">Extra approval for large payments</p>
                                                    </div>
                                                </div>

                                                {/* Notes */}
                                                <div className="space-y-2">
                                                    <Label>Notes</Label>
                                                    <Input
                                                        placeholder="Add notes about this vendor's payment restrictions..."
                                                        value={restrictions.notes || ''}
                                                        onChange={(e) => setRestrictions(prev => ({ ...prev, notes: e.target.value }))}
                                                    />
                                                </div>

                                                <div className="flex justify-end gap-2 pt-4">
                                                    <Button variant="outline" onClick={() => setSelectedVendor(null)}>
                                                        Cancel
                                                    </Button>
                                                    <Button onClick={saveRestrictions} disabled={saving}>
                                                        {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                                                        Save Restrictions
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-12 text-gray-500">
                                                <Building2 className="w-12 h-12 mb-3 opacity-50" />
                                                <p>Select a vendor from the list to configure restrictions</p>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </div>
    );
}
