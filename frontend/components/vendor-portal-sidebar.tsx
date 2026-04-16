'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import {
    LayoutDashboard, FileText, Receipt, FileSpreadsheet,
    Package, LogOut, User, Upload, Bell, Settings, CreditCard, Truck, FileCheck, ScrollText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

const navItems = [
    { href: '/vendor-portal/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/vendor-portal/purchase-orders', label: 'Purchase Orders', icon: FileText },
    { href: '/vendor-portal/bills', label: 'Submit Bills', icon: FileCheck, },
    { href: '/vendor-portal/delivery-notes', label: 'Delivery Notes', icon: Truck },
    { href: '/vendor-portal/shipments', label: 'Shipments', icon: Package, disabled: true },
    { href: '/vendor-portal/contracts', label: 'Contracts', icon: ScrollText },
    { href: '/vendor-portal/documents', label: 'Documents', icon: Upload },
    { href: '/vendor-portal/payments', label: 'Payments', icon: CreditCard },
    { href: '/vendor-portal/transactions', label: 'Transactions', icon: Receipt },
    { href: '/vendor-portal/statement', label: 'Statement', icon: FileSpreadsheet },
    { href: '/vendor-portal/notifications', label: 'Notifications', icon: Bell },
    { href: '/vendor-portal/profile', label: 'Profile', icon: Settings },
];

export function VendorPortalSidebar() {
    const pathname = usePathname();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { vendor, company, logout } = useVendorPortalAuth();
    const [imageError, setImageError] = useState(false);
    const [avatarError, setAvatarError] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        setImageError(false);
    }, [company?.logoUrl]);

    useEffect(() => {
        setAvatarError(false);
    }, [vendor?.profileImageUrl]);

    const getLogoUrl = (url: string) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        const apiUrl = process.env.NEXT_PUBLIC_API_URL;
        // Remove double slashes if invalid path concatenation
        const cleanUrl = url.startsWith('/') ? url : `/${url}`;
        return `${apiUrl}${cleanUrl}`;
    };

    return (
        <aside className={`w-64 flex flex-col border-r h-screen sticky top-0 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
            {/* Header */}
            <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                <div className="flex items-center gap-3">
                    {company?.logoUrl && !imageError ? (
                        <img
                            src={getLogoUrl(company.logoUrl)}
                            alt={company.name}
                            className="h-10 w-10 rounded-lg object-cover"
                            onError={() => setImageError(true)}
                        />
                    ) : (
                        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${isDark ? 'bg-emerald-500/20' : 'bg-emerald-100'}`}>
                            <Package className={`w-5 h-5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                        </div>
                    )}
                    <div className="flex-1 min-w-0">
                        <h1 className={`font-semibold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {company?.name || 'Company'}
                        </h1>
                        <p className={`text-xs ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>Vendor Portal</p>
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                    const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
                    const isDisabled = (item as any).disabled;

                    const handleClick = (e: React.MouseEvent) => {
                        if (isDisabled) {
                            e.preventDefault();
                            toast({
                                title: "🚧 Under Construction",
                                description: `${item.label} is coming soon! This feature is being developed.`,
                                duration: 3000,
                            });
                        }
                    };

                    return (
                        <Link key={item.href} href={isDisabled ? "#" : item.href} onClick={handleClick}>
                            <div className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all cursor-pointer
                                ${isDisabled
                                    ? isDark
                                        ? 'text-gray-600 cursor-not-allowed opacity-60'
                                        : 'text-gray-400 cursor-not-allowed opacity-60'
                                    : isActive
                                        ? isDark
                                            ? 'bg-emerald-500/20 text-emerald-400'
                                            : 'bg-emerald-50 text-emerald-600'
                                        : isDark
                                            ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]'
                                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                                }`}
                            >
                                <item.icon className={`w-5 h-5 ${isDisabled ? '' : isActive ? '' : isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                <span className="font-medium text-sm">{item.label}</span>
                                {isDisabled && (
                                    <span className={`ml-auto px-1 py-0.5 rounded text-[9px] font-bold ${isDark ? 'bg-yellow-500/20 text-yellow-400' : 'bg-yellow-100 text-yellow-700'}`}>
                                        Soon
                                    </span>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </nav>

            {/* User Section */}
            <div className={`p-3 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                    <div className="flex items-center gap-3 mb-3">
                        {vendor?.profileImageUrl && !avatarError ? (
                            <img
                                src={getLogoUrl(vendor.profileImageUrl)}
                                alt={vendor.name}
                                className="w-9 h-9 rounded-full object-cover border-2 border-emerald-500/20"
                                onError={() => setAvatarError(true)}
                            />
                        ) : (
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center ${isDark ? 'bg-emerald-500/20' : 'bg-emerald-100'}`}>
                                <User className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                            </div>
                        )}
                        <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                {vendor?.name || 'Vendor'}
                            </p>
                            <p className={`text-xs truncate ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                {vendor?.vendorCode}
                            </p>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={logout}
                        className={`w-full justify-start gap-2 ${isDark ? 'text-gray-400 hover:text-white hover:bg-[#3d4148]' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'}`}
                    >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                    </Button>
                </div>
            </div>
        </aside>
    );
}
