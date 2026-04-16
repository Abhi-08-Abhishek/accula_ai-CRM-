'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useToast } from '@/components/ui/use-toast';
import { employeeAuthApi } from '@/lib/api-client';

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    // Do NOT check auth on login page
    if (pathname === '/employee/login') return;

    const validate = async () => {
      const token = localStorage.getItem('employeeToken');

      // ❌ No token → redirect to login
      if (!token) {
        toast({
          title: 'Authentication Required',
          description: 'Please log in to access the employee dashboard',
          variant: 'destructive',
        });
        router.replace('/employee/login');
        return;
      }

      // 🎯 Now verify if token is valid
      try {
        await employeeAuthApi.getProfile(); // backend → valid only if token OK
      } catch (error) {
        console.error("❌ Invalid employee token:", error);

        // Clear everything
        localStorage.removeItem('employeeToken');
        localStorage.removeItem('employee');
        localStorage.removeItem('employeePermissions');

        toast({
          title: 'Session Expired',
          description: 'Please log in again',
          variant: 'destructive',
        });

        router.replace('/employee/login');
      }
    };

    validate();
  }, [router, toast, pathname]);

  return <>{children}</>;
}
