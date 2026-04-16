'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import {
    LayoutDashboard, Receipt, CreditCard, FileBarChart,
    Building2, LogOut, User, FileText, FolderOpen, Bell, Stamp, Truck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MessageSquare, Wallet } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

const navItems = [
    { href: '/portal/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/portal/invoices', label: 'Invoices', icon: Receipt },
    { href: '/portal/estimates', label: 'Estimates', icon: FileText },
    { href: '/portal/payments', label: 'Payments', icon: CreditCard },
    { href: '/portal/credit-notes', label: 'Credit Notes', icon: Wallet },
    { href: '/portal/shipments', label: 'Shipments', icon: Truck, disabled: true },
    { href: '/portal/contracts', label: 'Contracts', icon: Stamp },
    { href: '/portal/statement', label: 'Statement', icon: FileBarChart },
    { href: '/portal/documents', label: 'Documents', icon: FolderOpen },
    { href: '/portal/support', label: 'Support', icon: MessageSquare },
    { href: '/portal/notifications', label: 'Notifications', icon: Bell },
    { href: '/portal/profile', label: 'Profile', icon: User },
];

export function PortalSidebar() {
    const pathname = usePathname();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { customer, company, logout } = usePortalAuth();
    const { toast } = useToast();
    const [imageError, setImageError] = useState(false);
    const [avatarError, setAvatarError] = useState(false);

    useEffect(() => {
        setImageError(false);
    }, [company?.logoUrl]);

    useEffect(() => {
        setAvatarError(false);
    }, [customer?.profileImageUrl]);

    const getLogoUrl = (url: string) => {
        if (!url) return '';
        if (url.startsWith('http')) return url;
        const apiUrl = process.env.NEXT_PUBLIC_API_URL;
        const cleanUrl = url.startsWith('/') ? url : `/${url}`;
        return `${apiUrl}${cleanUrl}`;
    };

    return (
        <aside className={`w-64 flex flex-col border-r h-screen sticky top-0 print:hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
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
                        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${isDark ? 'bg-gradient-to-br from-blue-500/20 to-purple-500/20' : 'bg-gradient-to-br from-blue-100 to-purple-100'}`}>
                            <Building2 className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                        </div>
                    )}
                    <div className="flex-1 min-w-0">
                        <h1 className={`font-semibold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {company?.name || 'Company'}
                        </h1>
                        <p className={`text-xs ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>Customer Portal</p>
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
                                            ? 'bg-blue-500/20 text-blue-400'
                                            : 'bg-blue-50 text-blue-600'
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
                        {customer?.profileImageUrl && !avatarError ? (
                            <img
                                src={getLogoUrl(customer.profileImageUrl)}
                                alt={customer.name}
                                className="w-9 h-9 rounded-full object-cover border-2 border-blue-500/20"
                                onError={() => setAvatarError(true)}
                            />
                        ) : (
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                <User className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                            </div>
                        )}
                        <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                {customer?.name || 'Customer'}
                            </p>
                            <p className={`text-xs truncate ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                {customer?.email}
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
