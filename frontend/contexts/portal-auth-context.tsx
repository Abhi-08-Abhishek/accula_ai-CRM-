'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { portalAuthApi } from '@/lib/api-client';
import { portalDataApi } from '@/lib/portal-api';;

interface PortalCustomer {
    id: string;
    name: string;
    email: string;
    profileImageUrl?: string;
}

interface PortalCompany {
    id: string;
    name: string;
    logoUrl?: string;
}

interface PortalAuthContextType {
    token: string | null;
    customer: PortalCustomer | null;
    company: PortalCompany | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (email: string, password: string, companyId: string) => Promise<void>;
    logout: () => Promise<void>;
}

const PortalAuthContext = createContext<PortalAuthContextType | undefined>(undefined);

export function PortalAuthProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const [token, setToken] = useState<string | null>(null);
    const [customer, setCustomer] = useState<PortalCustomer | null>(null);
    const [company, setCompany] = useState<PortalCompany | null>(null);
    const [loading, setLoading] = useState(true);

    // Initialize from localStorage on mount and refresh profile
    useEffect(() => {
        const savedToken = localStorage.getItem('portal_token');
        const savedCustomer = localStorage.getItem('portal_customer');
        const savedCompany = localStorage.getItem('portal_company');

        if (savedToken) {
            setToken(savedToken);
            if (savedCustomer) setCustomer(JSON.parse(savedCustomer));
            if (savedCompany) setCompany(JSON.parse(savedCompany));

            // Fetch fresh profile data
            portalDataApi.getProfile()
                .then(response => {
                    const { customer: newCustomer, company: newCompany } = response.data;
                    setCustomer(newCustomer);
                    setCompany(newCompany);

                    // Update localStorage
                    localStorage.setItem('portal_customer', JSON.stringify(newCustomer));
                    localStorage.setItem('portal_company', JSON.stringify(newCompany));
                })
                .catch(err => {
                    console.error('Failed to refresh customer profile:', err);
                });
        }
        setLoading(false);
    }, []);

    const login = useCallback(async (email: string, password: string, companyId: string) => {
        const response = await portalAuthApi.login({ email, password, companyId });
        const { accessToken, refreshToken, customer: newCustomer, company: newCompany } = response.data;

        // Store in localStorage
        localStorage.setItem('portal_token', accessToken);
        localStorage.setItem('portal_refresh_token', refreshToken);
        localStorage.setItem('portal_customer', JSON.stringify(newCustomer));
        localStorage.setItem('portal_company', JSON.stringify(newCompany));

        // Update state
        setToken(accessToken);
        setCustomer(newCustomer);
        setCompany(newCompany);
    }, []);

    const logout = useCallback(async () => {
        try {
            await portalDataApi.logout();
        } catch (e) {
            // Ignore logout errors
        }

        // Clear localStorage
        localStorage.removeItem('portal_token');
        localStorage.removeItem('portal_refresh_token');
        localStorage.removeItem('portal_customer');
        localStorage.removeItem('portal_company');

        // Clear state
        setToken(null);
        setCustomer(null);
        setCompany(null);

        router.push('/portal/login');
    }, [token, router]);

    const value: PortalAuthContextType = {
        token,
        customer,
        company,
        isAuthenticated: !!token,
        loading,
        login,
        logout,
    };

    return (
        <PortalAuthContext.Provider value={value}>
            {children}
        </PortalAuthContext.Provider>
    );
}

export function usePortalAuth(): PortalAuthContextType {
    const context = useContext(PortalAuthContext);
    if (!context) {
        throw new Error('usePortalAuth must be used within a PortalAuthProvider');
    }
    return context;
}
