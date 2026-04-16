'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { adminAuthApi } from '@/lib/admin-api';

interface Admin {
    id: string;
    email: string;
    name: string;
    role: string;
    createdAt: string;
}

interface AdminContextType {
    admin: Admin | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    refreshAuth: () => Promise<void>;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export function AdminProvider({ children }: { children: React.ReactNode }) {
    const [admin, setAdmin] = useState<Admin | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const refreshAuth = useCallback(async () => {
        try {
            const token = localStorage.getItem('adminToken');
            if (!token) {
                setAdmin(null);
                setIsLoading(false);
                return;
            }

            const response = await adminAuthApi.getProfile();
            if (response.success && response.data) {
                setAdmin(response.data);
            } else {
                setAdmin(null);
                localStorage.removeItem('adminToken');
                localStorage.removeItem('adminRefreshToken');
                localStorage.removeItem('admin');
            }
        } catch (error) {
            console.error('Admin auth refresh error:', error);
            setAdmin(null);
            localStorage.removeItem('adminToken');
            localStorage.removeItem('adminRefreshToken');
            localStorage.removeItem('admin');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        // Check for stored admin on mount
        const storedAdmin = localStorage.getItem('admin');
        if (storedAdmin) {
            try {
                setAdmin(JSON.parse(storedAdmin));
            } catch (e) {
                console.error('Failed to parse stored admin:', e);
            }
        }
        refreshAuth();
    }, [refreshAuth]);

    const login = async (email: string, password: string) => {
        setIsLoading(true);
        try {
            const response = await adminAuthApi.login(email, password);
            if (response.success && response.data) {
                const { admin: adminData, accessToken, refreshToken } = response.data;
                setAdmin(adminData);
                localStorage.setItem('adminToken', accessToken);
                localStorage.setItem('adminRefreshToken', refreshToken);
                localStorage.setItem('admin', JSON.stringify(adminData));
            } else {
                throw new Error(response.message || 'Login failed');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        try {
            const refreshToken = localStorage.getItem('adminRefreshToken');
            if (refreshToken) {
                await adminAuthApi.logout(refreshToken);
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            setAdmin(null);
            localStorage.removeItem('adminToken');
            localStorage.removeItem('adminRefreshToken');
            localStorage.removeItem('admin');
        }
    };

    return (
        <AdminContext.Provider
            value={{
                admin,
                isLoading,
                isAuthenticated: !!admin,
                login,
                logout,
                refreshAuth,
            }}
        >
            {children}
        </AdminContext.Provider>
    );
}

export function useAdmin() {
    const context = useContext(AdminContext);
    if (context === undefined) {
        throw new Error('useAdmin must be used within an AdminProvider');
    }
    return context;
}
