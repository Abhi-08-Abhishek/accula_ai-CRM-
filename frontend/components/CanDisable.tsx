// src/components/CanDisable.tsx
"use client";
import React from "react";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/auth-context";

/**
 * <CanDisable resource="invoice" action="view">
 *   <button>Open invoice</button>
 * </CanDisable>
 * 
 * OR with render function:
 * 
 * <CanDisable resource="invoice" action="view">
 *   {(disabled) => <button disabled={disabled}>Open invoice</button>}
 * </CanDisable>
 *
 * - For admin users: always allowed (disabled = false)
 * - For employees: checks permissions (disabled = !hasPermission)
 */
type Props = {
    resource: string;
    action: string;
    children: React.ReactElement | ((disabled: boolean) => React.ReactElement);
    tooltip?: string;
};

export default function CanDisable({ resource, action, children, tooltip }: Props) {
    const { can, isAdmin } = usePermissions();
    const { employee } = useAuth();

    // Admin users always have full access - never disabled
    // Only check permissions for employees
    const allowed = isAdmin || !employee ? true : can(resource, action);
    const disabled = !allowed;

    // If children is a render function, call it with disabled state
    if (typeof children === 'function') {
        return children(disabled);
    }

    // For admin users, always render normally
    if (allowed) return children;

    // For employees without permission, clone with disabled props
    try {
        const props: any = {
            disabled: true,
            "aria-disabled": true,
            style: { pointerEvents: "none", opacity: 0.5, ...(children.props.style || {}) },
        };
        if (tooltip) props.title = tooltip;
        return React.cloneElement(children, props);
    } catch (err) {
        // fallback: just hide action
        return <span style={{ opacity: 0.6 }}>{children}</span>;
    }
}

