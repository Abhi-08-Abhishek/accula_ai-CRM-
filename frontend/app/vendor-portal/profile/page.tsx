'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi, vendorPortalMediaApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ImageUpload } from '@/components/ui/image-upload';
import { useToast } from '@/components/ui/use-toast';
import {
    User, Phone, MapPin, Building, CreditCard, Lock,
    Loader2, Save, Eye, EyeOff, Camera, MessageCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface VendorProfile {
    id: string;
    vendorCode: string;
    name: string;
    legalName?: string;
    displayName?: string;
    email: string;
    phone?: string;
    alternatePhone?: string;
    website?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    country: string;
    zipcode?: string;
    gstin?: string;
    pan?: string;
    tan?: string;
    msmeRegistered: boolean;
    msmeNumber?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    accountHolder?: string;
    upiId?: string;
    profileImageUrl?: string;
}

type TabType = 'contact' | 'address' | 'tax' | 'banking' | 'password';

export default function VendorPortalProfilePage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [profile, setProfile] = useState<VendorProfile | null>(null);
    const [activeTab, setActiveTab] = useState<TabType>('contact');

    // Form states
    const [contactForm, setContactForm] = useState({ phone: '', alternatePhone: '', website: '' });
    const [addressForm, setAddressForm] = useState({
        addressLine1: '', addressLine2: '', city: '', state: '', country: '', zipcode: ''
    });
    const [taxForm, setTaxForm] = useState({
        gstin: '', pan: '', tan: '', msmeRegistered: false, msmeNumber: ''
    });
    const [bankingForm, setBankingForm] = useState({
        bankName: '', accountNumber: '', ifscCode: '', accountHolder: '', upiId: ''
    });
    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '', newPassword: '', confirmPassword: ''
    });
    const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchProfile();
        }
    }, [isAuthenticated]);

    const fetchProfile = async () => {
        try {
            const response = await vendorPortalDataApi.getFullProfile();
            const p = response.data.profile;
            setProfile(p);

            // Initialize forms
            setContactForm({
                phone: p.phone || '',
                alternatePhone: p.alternatePhone || '',
                website: p.website || '',
            });
            setAddressForm({
                addressLine1: p.addressLine1 || '',
                addressLine2: p.addressLine2 || '',
                city: p.city || '',
                state: p.state || '',
                country: p.country || 'India',
                zipcode: p.zipcode || ''
            });
            setTaxForm({
                gstin: p.gstin || '',
                pan: p.pan || '',
                tan: p.tan || '',
                msmeRegistered: p.msmeRegistered || false,
                msmeNumber: p.msmeNumber || ''
            });
            setBankingForm({
                bankName: p.bankName || '',
                accountNumber: p.accountNumber || '',
                ifscCode: p.ifscCode || '',
                accountHolder: p.accountHolder || '',
                upiId: p.upiId || ''
            });
        } catch (err: any) {
            toast({
                title: 'Error',
                description: 'Failed to load profile',
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
    };

    const handleSaveContact = async () => {
        setSaving(true);
        try {
            await vendorPortalDataApi.updateContactInfo(contactForm);
            toast({ title: 'Success', description: 'Contact information updated' });
            fetchProfile();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to update contact info',
                variant: 'destructive'
            });
        } finally {
            setSaving(false);
        }
    };

    const handleSaveAddress = async () => {
        setSaving(true);
        try {
            await vendorPortalDataApi.updateAddress(addressForm);
            toast({ title: 'Success', description: 'Address updated' });
            fetchProfile();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to update address',
                variant: 'destructive'
            });
        } finally {
            setSaving(false);
        }
    };

    const handleSaveTax = async () => {
        setSaving(true);
        try {
            await vendorPortalDataApi.updateTaxInfo(taxForm);
            toast({ title: 'Success', description: 'Tax information updated' });
            fetchProfile();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to update tax info',
                variant: 'destructive'
            });
        } finally {
            setSaving(false);
        }
    };

    const handleSaveBanking = async () => {
        setSaving(true);
        try {
            await vendorPortalDataApi.updateBankingInfo(bankingForm);
            toast({ title: 'Success', description: 'Banking information updated' });
            fetchProfile();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to update banking info',
                variant: 'destructive'
            });
        } finally {
            setSaving(false);
        }
    };

    const handleChangePassword = async () => {
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            toast({ title: 'Error', description: 'Passwords do not match', variant: 'destructive' });
            return;
        }
        if (passwordForm.newPassword.length < 8) {
            toast({ title: 'Error', description: 'Password must be at least 8 characters', variant: 'destructive' });
            return;
        }
        setSaving(true);
        try {
            await vendorPortalDataApi.changePassword(passwordForm);
            toast({ title: 'Success', description: 'Password changed successfully' });
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to change password',
                variant: 'destructive'
            });
        } finally {
            setSaving(false);
        }
    };

    const tabs = [
        { id: 'contact' as TabType, label: 'Contact', icon: Phone },
        { id: 'address' as TabType, label: 'Address', icon: MapPin },
        { id: 'tax' as TabType, label: 'Tax Info', icon: Building },
        { id: 'banking' as TabType, label: 'Banking', icon: CreditCard },
        { id: 'password' as TabType, label: 'Password', icon: Lock },
    ];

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
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Profile Settings</h1>
                    <ThemeToggle />
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : profile ? (
                        <div className="max-w-4xl mx-auto">
                            {/* Profile Header */}
                            <div className={cn(
                                "rounded-xl border p-6 mb-6",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <div className="flex items-center gap-6">
                                    {/* Profile Image Upload */}
                                    <ImageUpload
                                        currentImage={profile.profileImageUrl}
                                        onUpload={async (file) => {
                                            try {
                                                const response = await vendorPortalMediaApi.uploadProfileImage(file);
                                                setProfile({ ...profile, profileImageUrl: response.data.profileImageUrl });
                                                toast({ title: 'Success', description: 'Profile image updated' });
                                            } catch (err: any) {
                                                toast({
                                                    title: 'Error',
                                                    description: err.response?.data?.message || 'Failed to upload image',
                                                    variant: 'destructive'
                                                });
                                                throw err;
                                            }
                                        }}
                                        size="lg"
                                        shape="circle"
                                    />
                                    <div>
                                        <h2 className={`text-xl font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {profile.name}
                                        </h2>
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            {profile.vendorCode} • {profile.email}
                                        </p>
                                        {profile.legalName && (
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                Legal Name: {profile.legalName}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Tabs */}
                            <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors",
                                            activeTab === tab.id
                                                ? (isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700')
                                                : (isDark ? 'text-gray-400 hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-gray-100')
                                        )}
                                    >
                                        <tab.icon className="w-4 h-4" />
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            <div className={cn(
                                "rounded-xl border p-6",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                {/* Contact Tab */}
                                {activeTab === 'contact' && (
                                    <div className="space-y-4">
                                        <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            Contact Information
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Phone
                                                </label>
                                                <Input
                                                    value={contactForm.phone}
                                                    onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                                                    placeholder="+91 XXXXX XXXXX"
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Alternate Phone
                                                </label>
                                                <Input
                                                    value={contactForm.alternatePhone}
                                                    onChange={(e) => setContactForm({ ...contactForm, alternatePhone: e.target.value })}
                                                    placeholder="+91 XXXXX XXXXX"
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Website
                                                </label>
                                                <Input
                                                    value={contactForm.website}
                                                    onChange={(e) => setContactForm({ ...contactForm, website: e.target.value })}
                                                    placeholder="https://www.example.com"
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                        </div>



                                        <Button
                                            onClick={handleSaveContact}
                                            disabled={saving}
                                            className="bg-emerald-600 hover:bg-emerald-700"
                                        >
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Changes
                                        </Button>
                                    </div>
                                )}

                                {/* Address Tab */}
                                {activeTab === 'address' && (
                                    <div className="space-y-4">
                                        <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            Address
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="md:col-span-2">
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Address Line 1
                                                </label>
                                                <Input
                                                    value={addressForm.addressLine1}
                                                    onChange={(e) => setAddressForm({ ...addressForm, addressLine1: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Address Line 2
                                                </label>
                                                <Input
                                                    value={addressForm.addressLine2}
                                                    onChange={(e) => setAddressForm({ ...addressForm, addressLine2: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    City
                                                </label>
                                                <Input
                                                    value={addressForm.city}
                                                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    State
                                                </label>
                                                <Input
                                                    value={addressForm.state}
                                                    onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Country
                                                </label>
                                                <Input
                                                    value={addressForm.country}
                                                    onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Zipcode
                                                </label>
                                                <Input
                                                    value={addressForm.zipcode}
                                                    onChange={(e) => setAddressForm({ ...addressForm, zipcode: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                        </div>
                                        <Button
                                            onClick={handleSaveAddress}
                                            disabled={saving}
                                            className="bg-emerald-600 hover:bg-emerald-700"
                                        >
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Changes
                                        </Button>
                                    </div>
                                )}

                                {/* Tax Tab */}
                                {activeTab === 'tax' && (
                                    <div className="space-y-4">
                                        <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            Tax Information
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    GSTIN
                                                </label>
                                                <Input
                                                    value={taxForm.gstin}
                                                    onChange={(e) => setTaxForm({ ...taxForm, gstin: e.target.value.toUpperCase() })}
                                                    placeholder="22AAAAA0000A1Z5"
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    PAN
                                                </label>
                                                <Input
                                                    value={taxForm.pan}
                                                    onChange={(e) => setTaxForm({ ...taxForm, pan: e.target.value.toUpperCase() })}
                                                    placeholder="AAAAA0000A"
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    TAN
                                                </label>
                                                <Input
                                                    value={taxForm.tan}
                                                    onChange={(e) => setTaxForm({ ...taxForm, tan: e.target.value.toUpperCase() })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    MSME Number
                                                </label>
                                                <Input
                                                    value={taxForm.msmeNumber}
                                                    onChange={(e) => setTaxForm({ ...taxForm, msmeNumber: e.target.value })}
                                                    disabled={!taxForm.msmeRegistered}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={taxForm.msmeRegistered}
                                                        onChange={(e) => setTaxForm({ ...taxForm, msmeRegistered: e.target.checked })}
                                                        className="w-4 h-4 rounded border-gray-300"
                                                    />
                                                    <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        MSME Registered
                                                    </span>
                                                </label>
                                            </div>
                                        </div>
                                        <Button
                                            onClick={handleSaveTax}
                                            disabled={saving}
                                            className="bg-emerald-600 hover:bg-emerald-700"
                                        >
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Changes
                                        </Button>
                                    </div>
                                )}

                                {/* Banking Tab */}
                                {activeTab === 'banking' && (
                                    <div className="space-y-4">
                                        <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            Banking Details
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Bank Name
                                                </label>
                                                <Input
                                                    value={bankingForm.bankName}
                                                    onChange={(e) => setBankingForm({ ...bankingForm, bankName: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Account Holder
                                                </label>
                                                <Input
                                                    value={bankingForm.accountHolder}
                                                    onChange={(e) => setBankingForm({ ...bankingForm, accountHolder: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Account Number
                                                </label>
                                                <Input
                                                    value={bankingForm.accountNumber}
                                                    onChange={(e) => setBankingForm({ ...bankingForm, accountNumber: e.target.value })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    IFSC Code
                                                </label>
                                                <Input
                                                    value={bankingForm.ifscCode}
                                                    onChange={(e) => setBankingForm({ ...bankingForm, ifscCode: e.target.value.toUpperCase() })}
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    UPI ID
                                                </label>
                                                <Input
                                                    value={bankingForm.upiId}
                                                    onChange={(e) => setBankingForm({ ...bankingForm, upiId: e.target.value })}
                                                    placeholder="name@upi"
                                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                                />
                                            </div>
                                        </div>
                                        <Button
                                            onClick={handleSaveBanking}
                                            disabled={saving}
                                            className="bg-emerald-600 hover:bg-emerald-700"
                                        >
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Changes
                                        </Button>
                                    </div>
                                )}

                                {/* Password Tab */}
                                {activeTab === 'password' && (
                                    <div className="space-y-4">
                                        <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            Change Password
                                        </h3>
                                        <div className="max-w-md space-y-4">
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Current Password
                                                </label>
                                                <div className="relative">
                                                    <Input
                                                        type={showPasswords.current ? 'text' : 'password'}
                                                        value={passwordForm.currentPassword}
                                                        onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136] pr-10' : 'pr-10'}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2"
                                                    >
                                                        {showPasswords.current ? (
                                                            <EyeOff className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        ) : (
                                                            <Eye className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    New Password
                                                </label>
                                                <div className="relative">
                                                    <Input
                                                        type={showPasswords.new ? 'text' : 'password'}
                                                        value={passwordForm.newPassword}
                                                        onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136] pr-10' : 'pr-10'}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2"
                                                    >
                                                        {showPasswords.new ? (
                                                            <EyeOff className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        ) : (
                                                            <Eye className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                            <div>
                                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    Confirm New Password
                                                </label>
                                                <div className="relative">
                                                    <Input
                                                        type={showPasswords.confirm ? 'text' : 'password'}
                                                        value={passwordForm.confirmPassword}
                                                        onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136] pr-10' : 'pr-10'}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2"
                                                    >
                                                        {showPasswords.confirm ? (
                                                            <EyeOff className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        ) : (
                                                            <Eye className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        <Button
                                            onClick={handleChangePassword}
                                            disabled={saving || !passwordForm.currentPassword || !passwordForm.newPassword}
                                            className="bg-emerald-600 hover:bg-emerald-700"
                                        >
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Lock className="w-4 h-4 mr-2" />}
                                            Change Password
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="text-center py-20">
                            <p className={`${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Failed to load profile</p>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
