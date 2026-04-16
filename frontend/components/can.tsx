// 'use client';

// import { useAuth } from '@/contexts/auth-context';
// import { ReactNode } from 'react';

// interface CanProps {
//     resource: string;
//     action: string;
//     children: ReactNode;
//     fallback?: ReactNode;
// }

// /**
//  * Permission-based rendering component
//  * Shows children only if user has permission, otherwise shows fallback
//  */
// export function Can({ resource, action, children, fallback = null }: CanProps) {
//     const { user, employee, employeePermissions } = useAuth();

//     // Admins can do everything
//     if (user) {
//         return <>{children}</>;
//     }

//     // Check employee permissions
//     if (employee && employeePermissions) {
//         const hasPermission = employeePermissions[resource]?.includes(action);
//         if (hasPermission) {
//             return <>{children}</>;
//         }
//     }

//     return <>{fallback}</>;
// }

// interface CannotProps {
//     resource: string;
//     action: string;
//     children: ReactNode;
// }

// /**
//  * Inverse permission component
//  * Shows children only if user does NOT have permission
//  */
// export function Cannot({ resource, action, children }: CannotProps) {
//     const { user, employee, employeePermissions } = useAuth();

//     // Admins can do everything, so they cannot see this
//     if (user) {
//         return null;
//     }

//     // Check employee permissions
//     if (employee && employeePermissions) {
//         const hasPermission = employeePermissions[resource]?.includes(action);
//         if (!hasPermission) {
//             return <>{children}</>;
//         }
//     }

//     return null;
// }

// interface CanDisableProps {
//     resource: string;
//     action: string;
//     children: (disabled: boolean) => ReactNode;
// }

// /**
//  * Permission-based disabling component
//  * Renders children with disabled state based on permission
//  * Useful for showing buttons but disabling them when user lacks permission
//  */
// export function CanDisable({ resource, action, children }: CanDisableProps) {
//     const { user, employee, employeePermissions } = useAuth();

//     // Admins can do everything
//     if (user) {
//         return <>{children(false)}</>;
//     }

//     // Check employee permissions
//     if (employee && employeePermissions) {
//         const hasPermission = employeePermissions[resource]?.includes(action);
//         return <>{children(!hasPermission)}</>;
//     }

//     // No user or employee - disable
//     return <>{children(true)}</>;
// }


// interface AdminOnlyProps {
//     children: ReactNode;
//     fallback?: ReactNode;
// }

// /**
//  * Shows children only for admin users (not employees)
//  */
// export function AdminOnly({ children, fallback = null }: AdminOnlyProps) {
//     const { user, employee } = useAuth();

//     if (user && !employee) {
//         return <>{children}</>;
//     }

//     return <>{fallback}</>;
// }

// interface EmployeeOnlyProps {
//     children: ReactNode;
//     fallback?: ReactNode;
// }

// /**
//  * Shows children only for employees (not admin users)
//  */
// export function EmployeeOnly({ children, fallback = null }: EmployeeOnlyProps) {
//     const { employee, user } = useAuth();

//     if (employee && !user) {
//         return <>{children}</>;
//     }

//     return <>{fallback}</>;
// }



// src/components/Can.tsx
"use client";
import React from "react";
import { usePermissions } from "@/hooks/usePermissions";

type CanProps = {
  resource: string;
  action: string;
  children: React.ReactNode;
  fallback?: React.ReactNode; // optional fallback when denied
};

/**
 * <Can resource="invoice" action="view">{children}</Can>
 * Renders `children` only if permitted; otherwise renders `fallback` or null.
 */
export default function Can({ resource, action, children, fallback = null }: CanProps) {
  const { can } = usePermissions();
  const allowed = can(resource, action);

  if (allowed) return <>{children}</>;
  return <>{fallback}</>;
}

