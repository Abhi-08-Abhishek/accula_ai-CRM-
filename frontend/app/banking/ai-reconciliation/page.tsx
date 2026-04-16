'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Redirect page: /banking/ai-reconciliation → /banking?tab=automation
 * 
 * This page has been consolidated into the Unified Banking Hub.
 * All AI reconciliation features are now available in the Automation tab.
 */
export default function AIReconciliationRedirectPage() {
    const router = useRouter();

    useEffect(() => {
        router.replace('/banking?tab=automation');
    }, [router]);

    return (
        <div className="flex items-center justify-center min-h-screen bg-[#1a1d21]">
            <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
                <p className="text-gray-400 text-sm">Redirecting to Banking Hub...</p>
            </div>
        </div>
    );
}
