'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { Button } from '@/components/ui/button';
import { Building2, Check, Plus, Trash, ChevronDown, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { selectSubscription, selectLimits, fetchSubscription } from '@/store/slices/subscriptionSlice';
import { deleteCompany as deleteCompanyThunk } from '@/store/slices/companySlice';
import { CompanyLogo } from '@/components/ui/CompanyLogo';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export function CompanySwitcher() {
  const { companies, activeCompany, switchCompany, refreshCompanies } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const subscription = useAppSelector(selectSubscription);
  const limits = useAppSelector(selectLimits);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [companyToDelete, setCompanyToDelete] = useState<string | null>(null);

  // Fetch subscription data on mount to ensure limits are populated
  useEffect(() => {
    if (activeCompany?.id) {
      dispatch(fetchSubscription({}));
    }
  }, [activeCompany?.id, dispatch]);

  // Identify plan type using planType (primary) OR price (fallback)
  const planType = subscription?.planType;
  const price = subscription?.price;

  // Use planType as primary identifier, price as fallback only
  // planType values: 'FreeTrial', 'Monthly' (Standard), 'Enterprise' (Pro), 'Annual'
  const isFreeTrial = planType === 'FreeTrial' || (planType === undefined && price === 0);
  const isStandard = planType === 'Monthly' || (planType === undefined && price === 499);
  const isPro = planType === 'Enterprise' || (planType === undefined && price === 999);
  const isAnnual = planType === 'Annual' || (planType === undefined && price === 4999);

  // Any paid plan (not free trial and has a known plan type)
  const isPaidPlan = isStandard || isPro || isAnnual;

  // Get maxCompanies from limits - use limits.maxCompanies if available
  // Only use fallback if limits.maxCompanies is explicitly null/undefined
  const maxCompanies = limits?.maxCompanies ?? (isPro ? 5 : isAnnual ? 10 : 1);

  // Can create company if paid plan and under limit
  const canCreateCompany = isPaidPlan && companies.length < maxCompanies;

  // Can switch company if not on free trial and has more than 1 company
  const canSwitchCompany = !isFreeTrial && companies.length > 1;



  const handleSwitch = async (companyId: string) => {

    if (isFreeTrial) {
      toast({
        title: 'Upgrade Required',
        description: 'Company switching is not available in Free Trial. Upgrade to Standard (₹499/month) or higher to manage multiple companies.',
        variant: 'destructive',
      });
      router.push('/subscription/plans');
      return;
    }

    try {
      await switchCompany(companyId);
      toast({
        title: 'Success',
        description: 'Company switched successfully',
      });
      router.refresh();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to switch company',
        variant: 'destructive',
      });
    }
  };

  const handleCreateCompany = () => {
    if (isFreeTrial) {
      toast({
        title: 'Upgrade Required',
        description: 'Creating additional companies is not available in Free Trial. Upgrade to Pro (₹999/month) for up to 5 companies or Annual (₹4999/year) for up to 10 companies.',
        variant: 'destructive',
      });
      router.push('/subscription/billing');
      return;
    }

    if (!canCreateCompany) {
      toast({
        title: 'Company Limit Reached',
        description: `You have reached the maximum of ${maxCompanies} ${maxCompanies === 1 ? 'company' : 'companies'}. Upgrade your plan to create more companies.`,
        variant: 'destructive',
      });
      router.push('/subscription/billing');
      return;
    }

    router.push('/companies/new');
  };

  const openDeleteDialog = (companyId: string) => {
    setCompanyToDelete(companyId);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!companyToDelete) return;

    try {
      await dispatch(deleteCompanyThunk(companyToDelete)).unwrap();

      toast({
        title: 'Deleted',
        description: 'Company deleted successfully',
      });

      setDeleteDialogOpen(false);
      await refreshCompanies();
      router.refresh();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete company',
        variant: 'destructive',
      });
    }
  };

  return (
    <>
      {/* MAIN DROPDOWN */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "h-9 px-3 gap-2 font-medium transition-colors",
              isDark
                ? "bg-[#2d3136] border-[#3d4148] text-white hover:bg-[#3d4148]"
                : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
            )}
          >
            <CompanyLogo
              logoUrl={activeCompany?.logoUrl}
              companyName={activeCompany?.name || 'Company'}
              size="sm"
              rounded="md"
            />
            <span className="truncate max-w-[120px]">{activeCompany?.name || 'Select Company'}</span>
            <ChevronDown className="w-4 h-4 opacity-50" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className={cn(
            "w-72",
            isDark ? "bg-[#232629] border-[#2d3136]" : ""
          )}
        >
          <DropdownMenuLabel className={cn(
            "text-xs uppercase tracking-wide font-semibold flex items-center justify-between",
            isDark ? "text-gray-400" : "text-gray-500"
          )}>
            <span>Switch Company</span>
            {isFreeTrial && <Lock className="w-3 h-3 text-gray-500" />}
          </DropdownMenuLabel>
          <DropdownMenuSeparator className={isDark ? "bg-[#2d3136]" : ""} />

          {companies.map((company) => (
            <DropdownMenuItem
              key={company.id}
              className={cn(
                "cursor-pointer flex items-center justify-between py-2.5 px-3",
                isDark ? "focus:bg-[#2d3136]" : "",
                isFreeTrial && activeCompany?.id !== company.id && "opacity-50"
              )}
              onClick={() => handleSwitch(company.id)}
            >
              <div className="flex items-center gap-3">
                <CompanyLogo
                  logoUrl={company.logoUrl}
                  companyName={company.name || 'Company'}
                  size="md"
                  rounded="lg"
                />
                <span className={cn("font-medium", isDark ? "text-gray-200" : "text-gray-700")}>
                  {company.name}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {activeCompany?.id === company.id && (
                  <Check className="w-4 h-4 text-[#0078d4]" />
                )}

                {/* DELETE BUTTON */}
                <button
                  className={cn(
                    "p-1 rounded hover:bg-red-500/10 transition-colors",
                    isDark ? "text-gray-400 hover:text-red-400" : "text-gray-400 hover:text-red-500"
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    openDeleteDialog(company.id);
                  }}
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </DropdownMenuItem>
          ))}

          <DropdownMenuSeparator className={isDark ? "bg-[#2d3136]" : ""} />

          <DropdownMenuItem
            onClick={handleCreateCompany}
            className={cn(
              "cursor-pointer py-2.5 px-3",
              isDark ? "focus:bg-[#2d3136]" : "",
              isFreeTrial && "opacity-50"
            )}
          >
            {isFreeTrial ? (
              <Lock className="mr-2 h-4 w-4 text-gray-400" />
            ) : (
              <Plus className="mr-2 h-4 w-4 text-[#0078d4]" />
            )}
            <span className={cn("font-medium", isDark ? "text-gray-200" : "text-gray-700")}>
              Create New Company
            </span>
            {isFreeTrial && (
              <span className="ml-auto text-xs text-gray-500">Upgrade</span>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* DELETE CONFIRMATION DIALOG */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
          <AlertDialogHeader>
            <AlertDialogTitle className={isDark ? "text-white" : ""}>Delete Company?</AlertDialogTitle>
            <AlertDialogDescription className={isDark ? "text-gray-400" : ""}>
              This action cannot be undone. All data for this company will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : ""}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
