'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function EmployeeHome() {
  const router = useRouter();

  useEffect(() => {
    // Replace instead of push → avoids back button going to redirect page
    router.replace('/employee/dashboard');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Redirecting to employee dashboard...</p>
      </div>
    </div>
  );
}
