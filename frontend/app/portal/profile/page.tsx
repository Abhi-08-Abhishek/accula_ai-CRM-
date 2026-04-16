'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ImageUpload } from '@/components/ui/image-upload';
import { useToast } from '@/components/ui/use-toast';
import { User, MapPin, Lock, Loader2, Save, CheckCircle, Bell, MessageCircle } from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';

type TabType = 'contact' | 'address' | 'password';

interface Profile {
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
    gstin: string;
    pan: string;
    tradeName: string;
    profileImageUrl?: string;
}

export default function PortalProfilePage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, customer } = usePortalAuth();

    const [tab, setTab] = useState<TabType>('contact');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [profile, setProfile] = useState<Profile | null>(null);

    // Form states
    const [contactForm, setContactForm] = useState({ phone: '', email: '' });
    const [addressForm, setAddressForm] = useState({ address: '', city: '', state: '', pincode: '', country: '' });
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchProfile();
    }, [isAuthenticated]);

    const fetchProfile = async () => {
        try {
            const res = await portalDataApi.getFullProfile();
            const p = res.data.profile;
            setProfile(p);
            setContactForm({ phone: p.phone || '', email: p.email || '' });
            setAddressForm({
                address: p.address || '',
                city: p.city || '',
                state: p.state || '',
                pincode: p.pincode || '',
                country: p.country || 'India'
            });
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load profile', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleContactUpdate = async () => {
        setSaving(true);
        try {
            await portalDataApi.updateContactInfo(contactForm);
            toast({ title: 'Success', description: 'Contact info updated' });
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to update contact info', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handleAddressUpdate = async () => {
        setSaving(true);
        try {
            await portalDataApi.updateAddress(addressForm);
            toast({ title: 'Success', description: 'Address updated' });
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to update address', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handlePasswordChange = async () => {
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            toast({ title: 'Error', description: 'Passwords do not match', variant: 'destructive' });
            return;
        }
        if (passwordForm.newPassword.length < 6) {
            toast({ title: 'Error', description: 'Password must be at least 6 characters', variant: 'destructive' });
            return;
        }
        setSaving(true);
        try {
            await portalDataApi.changePassword({
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword
            });
            toast({ title: 'Success', description: 'Password changed successfully' });
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to change password', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };



    const tabs = [
        { id: 'contact', label: 'Contact Info', icon: User },
        { id: 'address', label: 'Address', icon: MapPin },
        { id: 'password', label: 'Password', icon: Lock },
    ];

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
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Profile Settings</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-2xl mx-auto">
                        {/* User Info Header */}
                        <div className={cn(
                            "p-5 rounded-xl border mb-6",
                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                        )}>
                            <div className="flex items-center gap-6">
                                <ImageUpload
                                    currentImage={profile?.profileImageUrl || customer?.profileImageUrl}
                                    onUpload={async (file) => {
                                        try {
                                            const res = await portalDataApi.uploadProfileImage(file);
                                            // Update local state
                                            if (profile) {
                                                setProfile({ ...profile, profileImageUrl: res.data.profileImageUrl });
                                            }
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
                                        {profile?.name || customer?.name || 'Customer'}
                                    </h2>
                                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                        {profile?.email || customer?.email}
                                    </p>
                                    {profile?.gstin && (
                                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            GSTIN: {profile.gstin}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className={cn(
                            "flex gap-1 p-1 rounded-lg mb-6",
                            isDark ? 'bg-[#232629]' : 'bg-gray-100'
                        )}>
                            {tabs.map((t) => (
                                <button
                                    key={t.id}
                                    onClick={() => setTab(t.id as TabType)}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-md text-sm font-medium transition-all",
                                        tab === t.id
                                            ? isDark ? 'bg-[#3d4148] text-white' : 'bg-white text-gray-900 shadow-sm'
                                            : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'
                                    )}
                                >
                                    <t.icon className="w-4 h-4" />
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {/* Tab Content */}
                        {loading ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                            </div>
                        ) : (
                            <div className={cn(
                                "p-6 rounded-xl border",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                {tab === 'contact' && (
                                    <div className="space-y-4">
                                        <div>
                                            <Label className={isDark ? 'text-gray-300' : ''}>Email</Label>
                                            <Input
                                                type="email"
                                                value={contactForm.email}
                                                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <div>
                                            <Label className={isDark ? 'text-gray-300' : ''}>Phone</Label>
                                            <Input
                                                value={contactForm.phone}
                                                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <Button onClick={handleContactUpdate} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700">
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Changes
                                        </Button>
                                    </div>
                                )}

                                {tab === 'address' && (
                                    <div className="space-y-4">
                                        <div>
                                            <Label className={isDark ? 'text-gray-300' : ''}>Address</Label>
                                            <Input
                                                value={addressForm.address}
                                                onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label className={isDark ? 'text-gray-300' : ''}>City</Label>
                                                <Input
                                                    value={addressForm.city}
                                                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <Label className={isDark ? 'text-gray-300' : ''}>State</Label>
                                                <Input
                                                    value={addressForm.state}
                                                    onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label className={isDark ? 'text-gray-300' : ''}>PIN Code</Label>
                                                <Input
                                                    value={addressForm.pincode}
                                                    onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                                />
                                            </div>
                                            <div>
                                                <Label className={isDark ? 'text-gray-300' : ''}>Country</Label>
                                                <Input
                                                    value={addressForm.country}
                                                    onChange={(e) => setAddressForm({ ...addressForm, country: e.target.value })}
                                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                                />
                                            </div>
                                        </div>
                                        <Button onClick={handleAddressUpdate} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700">
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Address
                                        </Button>
                                    </div>
                                )}

                                {tab === 'password' && (
                                    <div className="space-y-4">
                                        <div>
                                            <Label className={isDark ? 'text-gray-300' : ''}>Current Password</Label>
                                            <Input
                                                type="password"
                                                value={passwordForm.currentPassword}
                                                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <div>
                                            <Label className={isDark ? 'text-gray-300' : ''}>New Password</Label>
                                            <Input
                                                type="password"
                                                value={passwordForm.newPassword}
                                                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <div>
                                            <Label className={isDark ? 'text-gray-300' : ''}>Confirm New Password</Label>
                                            <Input
                                                type="password"
                                                value={passwordForm.confirmPassword}
                                                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <Button onClick={handlePasswordChange} disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700">
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                                            Change Password
                                        </Button>
                                    </div>
                                )}


                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
