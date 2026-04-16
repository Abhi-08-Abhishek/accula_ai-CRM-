// src/hooks/usePermissions.ts
import { useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";

/**
 * usePermissions - Clean permission checker
 * - Admins have full access
 * - Employees check against their team permissions
 */
export function usePermissions() {
    const { user, employeePermissions } = useAuth();

    const can = useMemo(() => {
        return (resource: string, action: string) => {
            // Admins have full access
            if (user) return true;

            // No permissions loaded
            if (!employeePermissions) return false;

            // Check employee permissions from backend
            const actions = employeePermissions[resource];
            return actions?.includes(action) ?? false;
        };
    }, [user, employeePermissions]);

    return {
        can,
        permissions: employeePermissions,
        isAdmin: !!user,
    };
}
