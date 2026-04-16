'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// API base URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface PortalVendor {
    id: string;
    name: string;
    vendorCode: string;
    profileImageUrl?: string;
}

interface PortalCompany {
    id: string;
    name: string;
    logoUrl?: string;
}

interface VendorPortalAuthContextType {
    token: string | null;
    vendor: PortalVendor | null;
    company: PortalCompany | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (email: string, password: string, companyId: string) => Promise<void>;
    logout: () => Promise<void>;
}

const VendorPortalAuthContext = createContext<VendorPortalAuthContextType | undefined>(undefined);

export function VendorPortalAuthProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const [token, setToken] = useState<string | null>(null);
    const [vendor, setVendor] = useState<PortalVendor | null>(null);
    const [company, setCompany] = useState<PortalCompany | null>(null);
    const [loading, setLoading] = useState(true);

    // Initialize from localStorage on mount and refresh profile
    useEffect(() => {
        const savedToken = localStorage.getItem('vendor_portal_token');
        const savedVendor = localStorage.getItem('vendor_portal_vendor');
        const savedCompany = localStorage.getItem('vendor_portal_company');

        if (savedToken) {
            setToken(savedToken);
            if (savedVendor) setVendor(JSON.parse(savedVendor));
            if (savedCompany) setCompany(JSON.parse(savedCompany));

            // Fetch fresh profile data
            fetch(`${API_BASE_URL}/v1/vendor-portal/profile`, {
                headers: {
                    'Authorization': `Bearer ${savedToken}`
                }
            })
                .then(res => res.json())
                .then(data => {
                    if (data.success) {
                        // Update state
                        setVendor(data.vendor);
                        setCompany(data.company);

                        // Update localStorage
                        localStorage.setItem('vendor_portal_vendor', JSON.stringify(data.vendor));
                        localStorage.setItem('vendor_portal_company', JSON.stringify(data.company));
                    }
                })
                .catch(err => {
                    console.error('Failed to refresh vendor profile:', err);
                    // Optional: valid token check could go here
                });
        }
        setLoading(false);
    }, []);

    const login = useCallback(async (email: string, password: string, companyId: string) => {
        const response = await fetch(`${API_BASE_URL}/v1/vendor-portal/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, companyId }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Login failed');
        }

        const { accessToken, refreshToken, vendor: newVendor, company: newCompany } = data;

        // Store in localStorage
        localStorage.setItem('vendor_portal_token', accessToken);
        localStorage.setItem('vendor_portal_refresh_token', refreshToken);
        localStorage.setItem('vendor_portal_vendor', JSON.stringify(newVendor));
        localStorage.setItem('vendor_portal_company', JSON.stringify(newCompany));

        // Update state
        setToken(accessToken);
        setVendor(newVendor);
        setCompany(newCompany);
    }, []);

    const logout = useCallback(async () => {
        try {
            const savedToken = localStorage.getItem('vendor_portal_token');
            if (savedToken) {
                await fetch(`${API_BASE_URL}/v1/vendor-portal/auth/logout`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${savedToken}`
                    },
                });
            }
        } catch (e) {
            // Ignore logout errors
        }

        // Clear localStorage
        localStorage.removeItem('vendor_portal_token');
        localStorage.removeItem('vendor_portal_refresh_token');
        localStorage.removeItem('vendor_portal_vendor');
        localStorage.removeItem('vendor_portal_company');

        // Clear state
        setToken(null);
        setVendor(null);
        setCompany(null);

        router.push('/vendor-portal/login');
    }, [router]);

    const value: VendorPortalAuthContextType = {
        token,
        vendor,
        company,
        isAuthenticated: !!token,
        loading,
        login,
        logout,
    };

    return (
        <VendorPortalAuthContext.Provider value={value}>
            {children}
        </VendorPortalAuthContext.Provider>
    );
}

export function useVendorPortalAuth(): VendorPortalAuthContextType {
    const context = useContext(VendorPortalAuthContext);
    if (!context) {
        throw new Error('useVendorPortalAuth must be used within a VendorPortalAuthProvider');
    }
    return context;
}
