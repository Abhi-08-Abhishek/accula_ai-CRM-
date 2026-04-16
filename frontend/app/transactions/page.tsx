'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Redirect page: /transactions → /banking?tab=ledger
 * 
 * This page has been consolidated into the Unified Banking Hub.
 * All transaction management features are now available in the Transactions tab.
 */
export default function TransactionsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/banking?tab=ledger');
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
