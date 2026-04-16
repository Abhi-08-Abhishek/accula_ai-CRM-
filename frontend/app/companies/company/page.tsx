'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Loader2, Edit, CreditCard, CheckCircle, Clock, XCircle,
  Building2, MapPin, Landmark, Wallet, Settings, AlertCircle, RefreshCw, Camera,
  Download, Share2, CircleDot, Percent
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { updateCompany } from '@/store/slices/companySlice';
import { fetchSubscription, selectSubscription } from '@/store/slices/subscriptionSlice';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Input } from '@/components/ui/input';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ImageUpload } from '@/components/ui/image-upload';
import { mediaApi } from '@/lib/api-client';

import { WhatsAppSettings } from '@/components/settings/WhatsAppSettings';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

// Zod Validation Schema
const companySchema = z.any();

type CompanyFormData = z.infer<typeof companySchema>;

export default function CompanyProfilePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { activeCompany, refreshCompanies } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const dispatch = useAppDispatch();
  const subscription = useAppSelector(selectSubscription) as any;

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  // Subscription data comes from Redux selector directly
  const [activeTab, setActiveTab] = useState('general');

  // Calculate profile completion percentage
  const calculateProfileCompletion = () => {
    if (!activeCompany) return 0;
    const fields = [
      activeCompany.name, activeCompany.displayName, activeCompany.email, activeCompany.phone,
      activeCompany.website, activeCompany.addressLine1, activeCompany.city, activeCompany.state,
      activeCompany.zipcode, activeCompany.country, activeCompany.gstin, activeCompany.pan,
      activeCompany.bankName, activeCompany.accountNumber, activeCompany.ifscCode, activeCompany.industryType
    ];
    const filled = fields.filter(f => f && f.trim() !== '').length;
    return Math.round((filled / fields.length) * 100);
  };

  // Verification status for documents
  const getVerificationStatus = () => ({
    gstin: !!activeCompany?.gstin,
    pan: !!activeCompany?.pan,
    bank: !!(activeCompany?.bankName && activeCompany?.accountNumber && activeCompany?.ifscCode),
  });

  // Calculate subscription days remaining
  const getSubscriptionDaysLeft = () => {
    if (!subscription) return null;
    if (subscription.status === 'Trialing' && subscription.trialEnd) {
      return Math.max(0, Math.ceil((new Date(subscription.trialEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
    }
    if (subscription.status === 'Active') return 'Active';
    return null;
  };

  const profileCompletion = calculateProfileCompletion();
  const verificationStatus = getVerificationStatus();
  const subscriptionDaysLeft = getSubscriptionDaysLeft();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<any>({
    // Validation resolver removed per user request
    // resolver: zodResolver(companySchema),
  });

  // Fetch subscription data from Redux (force refresh to ensure latest data)
  useEffect(() => {
    dispatch(fetchSubscription({ force: true }));
  }, [dispatch]);

  // Subscription data is fetched via Redux thunk above

  // Load active company into form
  useEffect(() => {
    if (activeCompany) {
      reset({
        name: activeCompany.name || '',
        displayName: activeCompany.displayName || '',
        email: activeCompany.email || '',
        phone: activeCompany.phone || '',
        website: activeCompany.website || '',
        addressLine1: activeCompany.addressLine1 || '',
        addressLine2: activeCompany.addressLine2 || '',
        city: activeCompany.city || '',
        state: activeCompany.state || '',
        zipcode: activeCompany.zipcode || '',
        country: activeCompany.country || '',
        gstin: activeCompany.gstin || '',
        pan: activeCompany.pan || '',
        cin: activeCompany.cin || '',
        tan: activeCompany.tan || '',
        placeOfSupply: activeCompany.placeOfSupply || '',
        bankName: activeCompany.bankName || '',
        accountNumber: activeCompany.accountNumber || '',
        ifscCode: activeCompany.ifscCode || '',
        accountHolder: activeCompany.accountHolder || '',
        upiId: activeCompany.upiId || '',
        baseCurrency: activeCompany.baseCurrency || 'INR',
        fyStartMonth: activeCompany.fyStartMonth || 4,
        industryType: activeCompany.industryType || '',
      });
      setLogoUrl(activeCompany.logoUrl || null);
      setBannerUrl(activeCompany.bannerUrl || null);
      setLoading(false);
    }
  }, [activeCompany, reset]);

  const handleLogoUpload = async (file: File) => {
    try {
      const response = await mediaApi.uploadCompanyLogo(file);
      setLogoUrl(response.data.logoUrl);
      toast({ title: 'Success', description: 'Company logo updated' });
      await refreshCompanies();
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.response?.data?.message || 'Failed to upload logo',
        variant: 'destructive',
      });
      throw err;
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'Error', description: 'Image must be less than 5MB', variant: 'destructive' });
      return;
    }

    try {
      const response = await mediaApi.uploadCompanyBanner(file);
      setBannerUrl(response.data.bannerUrl);
      toast({ title: 'Success', description: 'Company banner updated' });
      await refreshCompanies();
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.response?.data?.message || 'Failed to upload banner',
        variant: 'destructive',
      });
    }
  };

  const onSubmit = async (data: CompanyFormData) => {
    if (!activeCompany) return;
    setUpdating(true);
    try {
      await dispatch(updateCompany({ id: activeCompany.id, data })).unwrap();
      toast({ title: 'Success', description: 'Company updated successfully' });
      await refreshCompanies();
      setDialogOpen(false);
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.response?.data?.message || 'Failed to update',
        variant: 'destructive',
      });
    } finally {
      setUpdating(false);
    }
  };

  const InputField = ({ label, field, type = 'text', placeholder = '' }: {
    label: string;
    field: string;
    type?: string;
    placeholder?: string;
  }) => {
    const error = (errors as any)[field]?.message;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={field} className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
          {label}
        </Label>
        <Input
          id={field}
          type={type}
          placeholder={placeholder}
          {...register(field)}
          className={cn(
            "h-10 transition-colors",
            error && "border-red-500 focus:border-red-500",
            isDark
              ? "bg-[#2d3136] border-[#3d4148] text-white placeholder:text-gray-500 focus:border-[#0078d4]"
              : "bg-white border-gray-200 focus:border-[#0078d4]"
          )}
        />
        {error && (
          <p className="text-xs text-red-500 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            {error}
          </p>
        )}
      </div>
    );
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { color: string; icon: any; label: string }> = {
      Trialing: { color: 'blue', icon: Clock, label: 'Free Trial' },
      Active: { color: 'emerald', icon: CheckCircle, label: 'Active' },
      Cancelled: { color: 'red', icon: XCircle, label: 'Cancelled' },
    };
    const { color, icon: Icon, label } = config[status] || config.Active;
    return (
      <Badge
        variant="outline"
        className={cn(
          "flex items-center gap-1 w-fit font-medium",
          color === 'emerald' && "border-emerald-500/30 text-emerald-500 bg-emerald-500/10",
          color === 'blue' && "border-blue-500/30 text-blue-500 bg-blue-500/10",
          color === 'red' && "border-red-500/30 text-red-500 bg-red-500/10"
        )}
      >
        <Icon className="w-3 h-3" />
        {label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className={cn("flex h-screen", isDark ? "bg-[#1a1d21]" : "bg-[#f4f5f7]")}>
        <Sidebar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className={cn("h-8 w-8 animate-spin mx-auto", isDark ? "text-gray-500" : "text-gray-400")} />
            <p className={cn("mt-2 text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Loading company...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex h-screen", isDark ? "bg-[#1a1d21]" : "bg-[#f4f5f7]")}>
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className={cn(
          "h-14 px-6 flex items-center justify-between border-b",
          isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
        )}>
          <div className="flex items-center gap-4">
            <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
              Company Profile
            </h1>
            {/* Profile Completion Badge */}
            <div className={cn(
              "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium",
              profileCompletion >= 80
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : profileCompletion >= 50
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
            )}>
              <Percent className="w-3 h-3" />
              {profileCompletion}% Complete
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                toast({ title: 'Coming Soon', description: 'PDF export will be available soon' });
              }}
              className={cn("h-8", isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : "")}
            >
              <Download className="w-4 h-4 mr-1.5" />
              Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                toast({ title: 'Link Copied', description: 'Profile link copied to clipboard' });
              }}
              className={cn("h-8", isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : "")}
            >
              <Share2 className="w-4 h-4 mr-1.5" />
              Share
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDialogOpen(true)}
              className={cn("h-8", isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : "")}
            >
              <Edit className="w-4 h-4 mr-1.5" />
              Edit
            </Button>
            <div className={cn("h-5 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
            <ThemeToggle />
            <CompanySwitcher />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto space-y-6">

            {/* Professional Company Header with Overlapping Logo */}
            <div className="relative">
              {/* Banner */}
              <div className="relative h-40 md:h-48 rounded-xl overflow-hidden border border-gray-200 dark:border-[#2d3136] group">
                {bannerUrl ? (
                  <img src={bannerUrl} alt="Company Banner" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 relative">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.1),transparent_50%)]" />
                    <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-black/20 to-transparent" />
                  </div>
                )}

                {/* Edit Banner Button */}
                <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <label htmlFor="banner-upload" className="cursor-pointer">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-black/60 hover:bg-black/80 text-white rounded-lg backdrop-blur-sm text-xs font-medium transition-colors">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{bannerUrl ? 'Change' : 'Add Cover'}</span>
                    </div>
                    <input
                      id="banner-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleBannerUpload}
                    />
                  </label>
                </div>
              </div>

              {/* Company Info Card - Overlapping Banner */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "relative mx-4 md:mx-6 -mt-16 rounded-xl border p-5 md:p-6",
                  isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-lg"
                )}
              >
                <div className="flex flex-col md:flex-row md:items-start gap-4 md:gap-6">
                  {/* Logo - Positioned to overlap */}
                  <div className="flex-shrink-0 -mt-12 md:-mt-14">
                    <div className={cn(
                      "rounded-xl border-4 overflow-hidden",
                      isDark ? "border-[#232629] bg-[#2d3136]" : "border-white bg-gray-50"
                    )}>
                      <ImageUpload
                        currentImage={logoUrl}
                        onUpload={handleLogoUpload}
                        size="lg"
                        shape="rounded"
                        label=""
                      />
                    </div>
                  </div>

                  {/* Company Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-3 flex-wrap">
                          <h2 className={cn("text-xl md:text-2xl font-bold truncate", isDark ? "text-white" : "text-gray-900")}>
                            {activeCompany?.displayName || activeCompany?.name}
                          </h2>
                          {subscription && getStatusBadge(subscription.status)}
                        </div>

                        {activeCompany?.email && (
                          <p className={cn("text-sm mt-1", isDark ? "text-gray-400" : "text-gray-500")}>
                            {activeCompany.email}
                          </p>
                        )}

                        {activeCompany?.industryType && (
                          <p className={cn("text-xs mt-1 flex items-center gap-1.5", isDark ? "text-gray-500" : "text-gray-400")}>
                            <Building2 className="w-3 h-3" />
                            {activeCompany.industryType}
                          </p>
                        )}

                        {/* Location */}
                        {(activeCompany?.city || activeCompany?.state) && (
                          <p className={cn("text-xs mt-1 flex items-center gap-1.5", isDark ? "text-gray-500" : "text-gray-400")}>
                            <MapPin className="w-3 h-3" />
                            {[activeCompany.city, activeCompany.state].filter(Boolean).join(', ')}
                          </p>
                        )}
                      </div>

                      {/* Subscription Days - Only if subscription exists */}
                      {subscriptionDaysLeft !== null && (
                        <div className={cn(
                          "flex-shrink-0 px-4 py-2 rounded-lg text-center",
                          isDark ? "bg-[#2d3136]" : "bg-gray-50"
                        )}>
                          <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                            {subscriptionDaysLeft}
                          </p>
                          <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-500")}>
                            {subscription?.status === 'Trialing' ? 'Days Trial Left' : 'Subscription'}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Verification Badges */}
                    <div className="flex flex-wrap gap-2 mt-4">
                      {activeCompany?.gstin && (
                        <Badge
                          variant="outline"
                          className="flex items-center gap-1.5 text-xs border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5"
                        >
                          <CheckCircle className="w-3 h-3" />
                          GSTIN Verified
                        </Badge>
                      )}
                      {activeCompany?.pan && (
                        <Badge
                          variant="outline"
                          className="flex items-center gap-1.5 text-xs border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5"
                        >
                          <CheckCircle className="w-3 h-3" />
                          PAN Verified
                        </Badge>
                      )}
                      {verificationStatus.bank && (
                        <Badge
                          variant="outline"
                          className="flex items-center gap-1.5 text-xs border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5"
                        >
                          <CheckCircle className="w-3 h-3" />
                          Bank Linked
                        </Badge>
                      )}
                      {/* Show pending badges only if there are verified ones too */}
                      {(activeCompany?.gstin || activeCompany?.pan || verificationStatus.bank) && (
                        <>
                          {!activeCompany?.gstin && (
                            <Badge
                              variant="outline"
                              className="flex items-center gap-1.5 text-xs border-gray-300 dark:border-gray-600 text-gray-500"
                            >
                              <CircleDot className="w-3 h-3" />
                              GSTIN Pending
                            </Badge>
                          )}
                          {!activeCompany?.pan && (
                            <Badge
                              variant="outline"
                              className="flex items-center gap-1.5 text-xs border-gray-300 dark:border-gray-600 text-gray-500"
                            >
                              <CircleDot className="w-3 h-3" />
                              PAN Pending
                            </Badge>
                          )}
                          {!verificationStatus.bank && (
                            <Badge
                              variant="outline"
                              className="flex items-center gap-1.5 text-xs border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/5"
                            >
                              <Clock className="w-3 h-3" />
                              Bank Pending
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Info Cards Grid */}
            <div className="grid md:grid-cols-2 gap-6">

              {/* General Information */}
              <Section title="General Information" icon={Building2} isDark={isDark}>
                <InfoRow label="Display Name" value={activeCompany?.displayName} isDark={isDark} />
                <InfoRow label="Email" value={activeCompany?.email} isDark={isDark} />
                <InfoRow label="Phone" value={activeCompany?.phone} isDark={isDark} />
                <InfoRow label="Website" value={activeCompany?.website} isDark={isDark} />
                <InfoRow label="Industry Type" value={activeCompany?.industryType} isDark={isDark} />
              </Section>

              {/* Address */}
              <Section title="Address" icon={MapPin} isDark={isDark}>
                <InfoRow label="Address Line 1" value={activeCompany?.addressLine1} isDark={isDark} />
                <InfoRow label="Address Line 2" value={activeCompany?.addressLine2} isDark={isDark} />
                <InfoRow label="City" value={activeCompany?.city} isDark={isDark} />
                <InfoRow label="State" value={activeCompany?.state} isDark={isDark} />
                <InfoRow label="PIN Code" value={activeCompany?.zipcode} isDark={isDark} />
                <InfoRow label="Country" value={activeCompany?.country} isDark={isDark} />
              </Section>

              {/* Tax Details */}
              <Section title="Tax Details" icon={Landmark} isDark={isDark}>
                <InfoRow label="GSTIN" value={activeCompany?.gstin} isDark={isDark} />
                <InfoRow label="PAN" value={activeCompany?.pan} isDark={isDark} />
                <InfoRow label="CIN" value={activeCompany?.cin} isDark={isDark} />
                <InfoRow label="TAN" value={activeCompany?.tan} isDark={isDark} />
                <InfoRow label="Place of Supply" value={activeCompany?.placeOfSupply} isDark={isDark} />
              </Section>

              {/* Bank Details */}
              <Section title="Bank Details" icon={Wallet} isDark={isDark}>
                <InfoRow label="Bank Name" value={activeCompany?.bankName} isDark={isDark} />
                <InfoRow label="Account Holder" value={activeCompany?.accountHolder} isDark={isDark} />
                <InfoRow label="Account Number" value={activeCompany?.accountNumber} isDark={isDark} />
                <InfoRow label="IFSC Code" value={activeCompany?.ifscCode} isDark={isDark} />
                <InfoRow label="UPI ID" value={activeCompany?.upiId} isDark={isDark} />
              </Section>

              {/* Settings */}
              <Section title="Settings" icon={Settings} isDark={isDark}>
                <InfoRow label="Base Currency" value={activeCompany?.baseCurrency} isDark={isDark} />
                <InfoRow label="Financial Year Start" value={`Month ${activeCompany?.fyStartMonth}`} isDark={isDark} />
              </Section>

              {/* Subscription */}
              <Section title="Subscription" icon={CreditCard} isDark={isDark}>
                {subscription ? (
                  <>
                    <InfoRow label="Plan" value={subscription.planName || 'Free Trial'} isDark={isDark} />
                    <div className={cn("flex justify-between py-2 border-b", isDark ? "border-[#2d3136]" : "border-gray-100")}>
                      <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Status</p>
                      <div>{getStatusBadge(subscription.status)}</div>
                    </div>
                    <InfoRow
                      label={subscription.status === 'Trialing' ? 'Trial Ends' : 'Next Billing'}
                      value={new Date(
                        subscription.status === 'Trialing' ? subscription.trialEnd : subscription.currentPeriodEnd
                      ).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      isDark={isDark}
                    />
                    <InfoRow label="Price" value={subscription.price ? `₹${subscription.price}/month` : 'Free'} isDark={isDark} />
                    <div className="pt-3">
                      <Button
                        variant="outline"
                        onClick={() => router.push('/subscription/billing')}
                        className={cn("w-full", isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : "")}
                      >
                        <CreditCard className="w-4 h-4 mr-2" />
                        View Billing History
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4">
                    <p className={cn("text-sm mb-3", isDark ? "text-gray-400" : "text-gray-500")}>No subscription found</p>
                    <Button onClick={() => router.push('/subscription/plans')} size="sm">
                      Subscribe Now
                    </Button>
                  </div>
                )}
              </Section>
            </div>

            {/* WhatsApp Own-Number Integration */}
            <div className="mt-8">
              <WhatsAppSettings />
            </div>
          </div>
        </main>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className={cn(
            "max-w-3xl max-h-[85vh] overflow-y-auto",
            isDark ? "bg-[#232629] border-[#2d3136]" : ""
          )}>
            <DialogHeader>
              <DialogTitle className={isDark ? "text-white" : ""}>Edit Company</DialogTitle>
              <DialogDescription className={isDark ? "text-gray-400" : ""}>
                Update your company information
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit(onSubmit)}>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
                <TabsList className={cn(
                  "grid grid-cols-5 w-full mb-4",
                  isDark ? "bg-[#2d3136]" : ""
                )}>
                  <TabsTrigger value="general" className={isDark ? "data-[state=active]:bg-[#0078d4] data-[state=active]:text-white" : ""}>
                    General
                  </TabsTrigger>
                  <TabsTrigger value="address" className={isDark ? "data-[state=active]:bg-[#0078d4] data-[state=active]:text-white" : ""}>
                    Address
                  </TabsTrigger>
                  <TabsTrigger value="tax" className={isDark ? "data-[state=active]:bg-[#0078d4] data-[state=active]:text-white" : ""}>
                    Tax
                  </TabsTrigger>
                  <TabsTrigger value="bank" className={isDark ? "data-[state=active]:bg-[#0078d4] data-[state=active]:text-white" : ""}>
                    Bank
                  </TabsTrigger>
                  <TabsTrigger value="settings" className={isDark ? "data-[state=active]:bg-[#0078d4] data-[state=active]:text-white" : ""}>
                    Settings
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="general" className="grid grid-cols-2 gap-4">
                  <InputField label="Company Name" field="name" placeholder="Acme Corporation" />
                  <InputField label="Display Name" field="displayName" placeholder="Acme" />
                  <InputField label="Email" field="email" type="email" placeholder="company@example.com" />
                  <InputField label="Phone" field="phone" placeholder="+91 98765 43210" />
                  <InputField label="Website" field="website" placeholder="https://example.com" />
                  <InputField label="Industry Type" field="industryType" placeholder="Technology" />
                </TabsContent>

                <TabsContent value="address" className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <InputField label="Address Line 1" field="addressLine1" placeholder="Street address" />
                  </div>
                  <div className="col-span-2">
                    <InputField label="Address Line 2" field="addressLine2" placeholder="Apartment, suite, etc." />
                  </div>
                  <InputField label="City" field="city" placeholder="Mumbai" />
                  <InputField label="State" field="state" placeholder="Maharashtra" />
                  <InputField label="PIN Code" field="zipcode" placeholder="400001" />
                  <InputField label="Country" field="country" placeholder="India" />
                </TabsContent>

                <TabsContent value="tax" className="grid grid-cols-2 gap-4">
                  <InputField label="GSTIN" field="gstin" placeholder="22AAAAA0000A1Z5" />
                  <InputField label="PAN" field="pan" placeholder="AAAAA0000A" />
                  <InputField label="CIN" field="cin" placeholder="U12345MH2024PTC123456" />
                  <InputField label="TAN" field="tan" placeholder="AAAA00000A" />
                  <div className="col-span-2">
                    <InputField label="Place of Supply" field="placeOfSupply" placeholder="Maharashtra" />
                  </div>
                </TabsContent>

                <TabsContent value="bank" className="grid grid-cols-2 gap-4">
                  <InputField label="Bank Name" field="bankName" placeholder="State Bank of India" />
                  <InputField label="Account Holder" field="accountHolder" placeholder="Company Name" />
                  <InputField label="Account Number" field="accountNumber" placeholder="1234567890123456" />
                  <InputField label="IFSC Code" field="ifscCode" placeholder="SBIN0001234" />
                  <div className="col-span-2">
                    <InputField label="UPI ID" field="upiId" placeholder="company@upi" />
                  </div>
                </TabsContent>

                <TabsContent value="settings" className="grid grid-cols-2 gap-4">
                  <InputField label="Base Currency" field="baseCurrency" placeholder="INR" />
                  <div className="space-y-1.5">
                    <Label className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                      Financial Year Start Month
                    </Label>
                    <select
                      {...register('fyStartMonth', { valueAsNumber: true })}
                      className={cn(
                        "w-full h-10 px-3 rounded-md border transition-colors",
                        isDark
                          ? "bg-[#2d3136] border-[#3d4148] text-white"
                          : "bg-white border-gray-200"
                      )}
                    >
                      {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((month, i) => (
                        <option key={i} value={i + 1}>{month}</option>
                      ))}
                    </select>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-[#2d3136]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  className={isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : ""}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={updating}
                  className="bg-[#0078d4] hover:bg-[#106ebe] text-white"
                >
                  {updating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Save Changes
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// Reusable Section Component
const Section = ({ title, icon: Icon, children, isDark }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className={cn(
      "rounded-xl border p-5 transition-shadow hover:shadow-md",
      isDark
        ? "bg-[#232629] border-[#2d3136] hover:border-[#3d4148]"
        : "bg-white border-gray-200 shadow-sm"
    )}
  >
    <div className="flex items-center gap-2.5 mb-4">
      <div className={cn(
        "w-8 h-8 rounded-lg flex items-center justify-center",
        isDark ? "bg-[#0078d4]/20" : "bg-[#0078d4]/10"
      )}>
        <Icon className="w-4 h-4 text-[#0078d4]" />
      </div>
      <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>{title}</h3>
    </div>
    <div className="space-y-2">{children}</div>
  </motion.div>
);

// Reusable InfoRow Component
const InfoRow = ({ label, value, isDark }: any) => (
  <div className={cn(
    "flex justify-between py-2 border-b last:border-none",
    isDark ? "border-[#2d3136]" : "border-gray-100"
  )}>
    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>{label}</p>
    <p className={cn("text-sm font-medium text-right max-w-[60%]", isDark ? "text-gray-200" : "text-gray-900")}>
      {value || '-'}
    </p>
  </div>
);
