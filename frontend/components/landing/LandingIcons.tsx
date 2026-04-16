'use client';

import React from 'react';

// Custom SVG Icons for professional landing page look

export function ChatbotIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="12" y="15" width="56" height="45" rx="10" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <circle cx="30" cy="38" r="6" fill="#fbbf24" />
            <circle cx="50" cy="38" r="6" fill="#fbbf24" />
            <path d="M32 50 Q40 56 48 50" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M40 60 L40 70 L50 60" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="58" cy="22" r="6" fill="#22c55e" />
            <path d="M56 22 L60 22" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

export function SmartCallingIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="20" y="10" width="40" height="60" rx="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <rect x="28" y="18" width="24" height="36" rx="2" fill="currentColor" fillOpacity="0.1" />
            <circle cx="40" cy="62" r="4" fill="currentColor" fillOpacity="0.4" />
            <path d="M32 30 L48 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M32 38 L44 38" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="55" cy="20" r="10" fill="#22c55e" />
            <path d="M52 20 L55 23 L60 17" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15 45 Q10 50 15 55 Q20 60 25 55" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" />
            <path d="M10 42 Q3 50 10 58 Q18 66 28 58" stroke="#22c55e" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.5" />
        </svg>
    );
}

export function PortalsIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="8" y="12" width="64" height="56" rx="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <rect x="8" y="12" width="64" height="14" rx="8" fill="currentColor" fillOpacity="0.3" />
            <circle cx="16" cy="19" r="3" fill="#ef4444" />
            <circle cx="25" cy="19" r="3" fill="#eab308" />
            <circle cx="34" cy="19" r="3" fill="#22c55e" />
            <circle cx="40" cy="45" r="12" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" />
            <path d="M40 40 L40 50 M35 45 L45 45" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <rect x="20" y="58" width="40" height="6" rx="3" fill="currentColor" fillOpacity="0.4" />
        </svg>
    );
}

export function TeamIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <circle cx="40" cy="25" r="12" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" />
            <circle cx="20" cy="35" r="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="60" cy="35" r="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.5" />
            <path d="M15 65 Q40 50 65 65" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <path d="M25 60 Q40 52 55 60" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" />
        </svg>
    );
}

export function GSTIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="15" y="10" width="50" height="60" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <rect x="22" y="18" width="36" height="8" rx="2" fill="currentColor" fillOpacity="0.3" />
            <path d="M22 32 L50 32" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M22 40 L45 40" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M22 48 L40 48" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="55" cy="55" r="12" fill="#22c55e" />
            <path d="M50 55 L54 59 L62 50" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

export function BankingIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <path d="M10 35 L40 15 L70 35" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <rect x="10" y="35" width="60" height="6" fill="currentColor" fillOpacity="0.3" />
            <rect x="15" y="41" width="8" height="20" fill="currentColor" fillOpacity="0.3" />
            <rect x="28" y="41" width="8" height="20" fill="currentColor" fillOpacity="0.3" />
            <rect x="44" y="41" width="8" height="20" fill="currentColor" fillOpacity="0.3" />
            <rect x="57" y="41" width="8" height="20" fill="currentColor" fillOpacity="0.3" />
            <rect x="10" y="61" width="60" height="8" rx="2" fill="currentColor" fillOpacity="0.4" />
            <circle cx="60" cy="25" r="8" fill="#3b82f6" />
            <path d="M57 25 L60 25 L60 22 M60 25 L63 28" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
    );
}

export function InventoryIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="12" y="20" width="56" height="45" rx="4" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <rect x="20" y="28" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" />
            <rect x="42" y="28" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" />
            <rect x="20" y="46" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" />
            <rect x="42" y="46" width="18" height="14" rx="2" fill="#fbbf24" fillOpacity="0.5" stroke="#fbbf24" strokeWidth="1.5" />
            <path d="M48 53 L51 56 L56 50" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

export function ReceivablesIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="15" y="12" width="50" height="56" rx="4" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <rect x="22" y="20" width="36" height="10" rx="2" fill="currentColor" fillOpacity="0.3" />
            <path d="M22 38 L50 38" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M22 46 L42 46" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M22 54 L38 54" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="55" cy="55" r="10" fill="#3b82f6" />
            <path d="M52 55 L55 55 L55 52" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <path d="M55 55 L58 58" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

export function PayablesIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="10" y="18" width="60" height="44" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <rect x="10" y="18" width="60" height="12" fill="currentColor" fillOpacity="0.3" />
            <circle cx="24" cy="45" r="8" fill="currentColor" fillOpacity="0.3" />
            <path d="M42 40 L60 40" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M42 48 L55 48" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M42 56 L50 56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="60" cy="55" r="8" fill="#22c55e" />
            <path d="M57 55 L63 55 M60 52 L60 58" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

export function ReportsIcon({ className = "w-8 h-8" }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 80" fill="none" className={className}>
            <rect x="10" y="15" width="60" height="50" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
            <path d="M20 50 L30 40 L40 45 L55 25" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="55" cy="25" r="4" fill="#22c55e" />
            <rect x="18" y="55" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.4" />
            <rect x="30" y="55" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.4" />
            <rect x="42" y="55" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.4" />
            <rect x="54" y="55" width="8" height="4" rx="1" fill="#fbbf24" />
        </svg>
    );
}

// Map feature IDs to icons
export const featureIconMap: Record<string, React.FC<{ className?: string }>> = {
    chatbot: ChatbotIcon,
    calling: SmartCallingIcon,
    portals: PortalsIcon,
    teams: TeamIcon,
    gst: GSTIcon,
    banking: BankingIcon,
    inventory: InventoryIcon,
};

export const capabilityIconMap: Record<string, React.FC<{ className?: string }>> = {
    receivables: ReceivablesIcon,
    payables: PayablesIcon,
    portals: PortalsIcon,
    inventory: InventoryIcon,
    reports: ReportsIcon,
};
