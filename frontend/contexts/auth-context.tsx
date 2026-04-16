
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  authApi,
  companyApi,
  employeeAuthApi,
  teamApi
} from "@/lib/api-client";
import { store } from '@/store/store';
import { fetchSubscription } from '@/store/slices/subscriptionSlice';


type User = {
  id: string;
  name?: string;
  email?: string;
  activeCompanyId?: string | null;
  profileImageUrl?: string;
};

type Company = {
  id: string;
  name?: string;
  displayName?: string;
  [k: string]: any;
};

type Employee = {
  id: string;
  employeeId: string;
  name?: string;
  email?: string;
  companyId?: string;
  role?: string;
  profileImageUrl?: string;
  company?: Company;
  teamMembers?: any[];
};

type AuthContextType = {
  user: User | null;
  companies: Company[];
  activeCompany: Company | null;
  employee: Employee | null;
  employeePermissions: Record<string, string[]>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  switchCompany: (companyId: string) => Promise<void>;
  refreshCompanies: () => Promise<Company[]>;
  loginEmployee: (email: string, password: string) => Promise<void>;
  logoutEmployee: () => Promise<void>;
  hasPermission: (resource: string, action: string) => boolean;
  loading: boolean;
  setActiveCompany: (company: Company | null) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [activeCompany, setActiveCompanyState] = useState<Company | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [employeePermissions, setEmployeePermissions] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState<boolean>(true);

  // -----------------------------------------------
  // ADMIN -> Update activeCompany + store in storage
  // -----------------------------------------------
  const setActiveCompany = (company: Company | null) => {
    setActiveCompanyState(company);
    if (user) {
      const updatedUser = { ...user, activeCompanyId: company?.id || null };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
  };

  // Initial Auth Check
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      // Admin token
      const adminToken = localStorage.getItem('token');
      // Admin token - parallelize API calls for faster loading
      if (adminToken) {
        try {
          // Fetch profile + companies in parallel for faster initial load
          const [profileRes, companiesRes] = await Promise.all([
            authApi.getProfile(),
            companyApi.getList()
          ]);

          const userData = profileRes.data.user || profileRes.data;
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));

          // Set companies from parallel fetch
          const list = companiesRes.data.companies || companiesRes.data || [];
          setCompanies(list);

          // Set active company
          if (userData?.activeCompanyId) {
            const active = list.find((c: Company) => String(c.id) === String(userData.activeCompanyId));
            if (active) {
              setActiveCompanyState(active);
            } else {
              setActiveCompanyState(list[0] || null);
            }
          } else {
            setActiveCompanyState(list[0] || null);
          }

          // Dispatch subscription fetch (non-blocking)
          store.dispatch(fetchSubscription({}));
        } catch (err) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setUser(null);
        }
      }

      // Employee token
      const employeeToken = localStorage.getItem('employeeToken');
      // console.log("EMPLOYEE TOKEN STORED:", localStorage.getItem("employeeToken"));

      if (employeeToken) {
        try {
          const accessRes = await employeeAuthApi.getAccess();
          if (accessRes.data.success) {
            setEmployeePermissions(accessRes.data.permissions || {});
            localStorage.setItem(
              'employeePermissions',
              JSON.stringify(accessRes.data.permissions || {})
            );
          }

          const storedEmp = localStorage.getItem('employee');
          if (storedEmp) {
            const emp = JSON.parse(storedEmp);
            setEmployee(emp);

            if (emp.company) setActiveCompanyState(emp.company);

            // Fetch fresh employee profile
            try {
              const profileRes = await teamApi.getEmployeeProfile();
              if (profileRes.data.success) {
                const freshEmp = profileRes.data.data.employee || profileRes.data.data;
                setEmployee(freshEmp);
                localStorage.setItem('employee', JSON.stringify(freshEmp));
                if (freshEmp.company) setActiveCompanyState(freshEmp.company);
              }
            } catch (pErr) {
              console.error("Failed to refresh employee profile:", pErr);
            }
          }
        } catch (err) {
          localStorage.removeItem('employeeToken');
          localStorage.removeItem('employee');
          localStorage.removeItem('employeePermissions');
          setEmployee(null);
          setEmployeePermissions({});
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // -----------------------------------------
  // EMPLOYEE AUTO-SET COMPANY (THE FIX)
  // -----------------------------------------
  useEffect(() => {
    if (employee && employee.companyId && !activeCompany) {
      setActiveCompanyState({
        id: employee.companyId,
        ...employee.company,
      });
    }
  }, [employee, activeCompany]);

  // -----------------------------------------
  // LOAD COMPANIES FOR ADMIN
  // -----------------------------------------
  const refreshCompanies = async (): Promise<Company[]> => {
    try {
      const resp = await companyApi.getList();
      const list = resp.data.companies || resp.data || [];

      setCompanies(list);

      if (user?.activeCompanyId) {
        const active = list.find(
          (c: Company) => String(c.id) === String(user.activeCompanyId)
        );
        if (active) {
          setActiveCompanyState(active);
          return list;
        }
      }

      setActiveCompanyState(list[0] || null);
      return list;
    } catch (err) {
      setCompanies([]);
      setActiveCompanyState(null);
      return [];
    }
  };

  // -----------------------------------------
  // ADMIN LOGIN
  // -----------------------------------------
  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    const { accessToken, refreshToken } = res.data;
    const userData = res.data.user;

    // Store both tokens
    localStorage.setItem('token', accessToken);
    localStorage.setItem('refreshToken', refreshToken);

    // Clear employee login
    localStorage.removeItem('employeeToken');
    localStorage.removeItem('employee');
    localStorage.removeItem('employeePermissions');
    setEmployee(null);

    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));

    await refreshCompanies();
    // Load subscription data for plan limits
    store.dispatch(fetchSubscription({}));
  };

  // -----------------------------------------
  // ADMIN REGISTER
  // -----------------------------------------
  const register = async (name: string, email: string, password: string) => {
    const res = await authApi.register({ name, email, password });
    const { accessToken, refreshToken } = res.data;
    const userData = res.data.user;

    // Store both tokens
    localStorage.setItem('token', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);

    await refreshCompanies();
    // Load subscription data for plan limits
    store.dispatch(fetchSubscription({}));
  };

  // -----------------------------------------
  // ADMIN LOGOUT
  // -----------------------------------------
  const logout = async () => {
    try {
      await authApi.logout();
    } catch { }

    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');

    setUser(null);
    setCompanies([]);
    setActiveCompanyState(null);

    // Clear employee also
    localStorage.removeItem('employeeToken');
    localStorage.removeItem('employee');
    localStorage.removeItem('employeePermissions');
    setEmployee(null);
    setEmployeePermissions({});
  };

  // -----------------------------------------
  // ADMIN SWITCH COMPANY
  // -----------------------------------------
  const switchCompany = async (companyId: string) => {
    await companyApi.switch({ companyId });

    const company = companies.find((c) => String(c.id) === String(companyId));
    if (company) setActiveCompany(company);

    if (user) {
      const updatedUser = { ...user, activeCompanyId: companyId };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
    }

    // MULTI-TENANT SAFETY: Clear all cached data when switching companies
    // This is critical for SaaS apps to prevent data leakage between tenants
    store.dispatch({ type: 'invoices/resetCache' });
    store.dispatch({ type: 'customers/resetCache' });
    store.dispatch({ type: 'products/resetCache' });
    store.dispatch({ type: 'team/resetCache' });
    store.dispatch({ type: 'transactions/resetCache' });
    store.dispatch({ type: 'reminder/resetCache' });
    store.dispatch({ type: 'report/resetCache' });
    store.dispatch({ type: 'gst/resetCache' });
    store.dispatch({ type: 'digest/resetCache' });
    store.dispatch({ type: 'subscription/resetCache' });

    // Refresh subscription for new company
    store.dispatch(fetchSubscription({ force: true }));
  };

  // -----------------------------------------
  // EMPLOYEE LOGIN
  // -----------------------------------------
  // Login by email (preferred for multi-tenant) or employeeId
  const loginEmployee = async (email: string, password: string) => {
    const res = await employeeAuthApi.login({ email, password });
    const d = res.data;

    const accessToken = d?.data?.accessToken;
    const employeeData: Employee = d?.data?.employee;

    if (!accessToken) throw new Error('Employee login failed');

    localStorage.setItem('employeeToken', accessToken);
    localStorage.setItem('employee', JSON.stringify(employeeData));

    // Clear admin
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);

    setEmployee(employeeData);

    if (employeeData.company) {
      setActiveCompanyState(employeeData.company);
    }

    // Give axios time to update header
    await new Promise((r) => setTimeout(r, 100));

    // Fetch permissions
    const accessRes = await employeeAuthApi.getAccess();
    if (accessRes.data.success) {
      setEmployeePermissions(accessRes.data.permissions);
      localStorage.setItem(
        "employeePermissions",
        JSON.stringify(accessRes.data.permissions)
      );
    }
  };


  // -----------------------------------------
  // EMPLOYEE LOGOUT
  // -----------------------------------------
  const logoutEmployee = async () => {
    try {
      await employeeAuthApi.logout();
    } catch { }

    localStorage.removeItem('employeeToken');
    localStorage.removeItem('employee');
    localStorage.removeItem('employeePermissions');

    setEmployee(null);
    setEmployeePermissions({});
    setActiveCompanyState(null);
  };

  // -----------------------------------------
  // PERMISSION CHECK
  // -----------------------------------------
  const hasPermission = (resource: string, action: string): boolean => {
    if (user) return true; // admin
    if (!employee) return false;
    return employeePermissions[resource]?.includes(action) || false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        companies,
        activeCompany,
        employee,
        employeePermissions,
        login,
        register,
        logout,
        switchCompany,
        refreshCompanies,
        loginEmployee,
        logoutEmployee,
        hasPermission,
        loading,
        setActiveCompany,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
