'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppDispatch } from '@/store/hooks';
import { createCompany } from '@/store/slices/companySlice';
import { useToast } from '@/components/ui/use-toast';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import {
  Loader2, Building2, MapPin, Landmark, CreditCard, Settings,
  ChevronRight, Check, ArrowLeft, AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

// Zod Validation Schema
const companySchema = z.any();

type CompanyFormData = z.infer<typeof companySchema>;

// Step configuration
const steps = [
  { id: 1, title: 'Basic Info', icon: Building2, description: 'Company name and contact', fields: ['name', 'legalName', 'displayName', 'email', 'phone', 'website'] },
  { id: 2, title: 'Address', icon: MapPin, description: 'Location details', fields: ['addressLine1', 'addressLine2', 'city', 'state', 'zipcode', 'country'] },
  { id: 3, title: 'Tax Details', icon: Landmark, description: 'GST, PAN, and other tax info', fields: ['gstin', 'pan', 'cin', 'tan', 'placeOfSupply'] },
  { id: 4, title: 'Bank Details', icon: CreditCard, description: 'Banking information', fields: ['bankName', 'accountNumber', 'ifscCode', 'accountHolder', 'upiId'] },
  { id: 5, title: 'Settings', icon: Settings, description: 'Currency and preferences', fields: ['baseCurrency', 'fyStartMonth', 'industryType', 'enableGst', 'enableTds'] },
];

export default function NewCompanyPage() {
  const { refreshCompanies } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);

  const {
    register,
    handleSubmit,
    formState: { errors },
    trigger,
    watch,
    setValue,
  } = useForm<any>({
    // Validation resolver removed per user request
    // resolver: zodResolver(companySchema),
    defaultValues: {
      name: '',
      legalName: '',
      displayName: '',
      email: '',
      phone: '',
      website: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      zipcode: '',
      country: 'India',
      gstin: '',
      pan: '',
      cin: '',
      tan: '',
      placeOfSupply: '',
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      accountHolder: '',
      upiId: '',
      baseCurrency: 'INR',
      fyStartMonth: 4,
      industryType: '',
      enableGst: true,
      enableTds: false,
      logoUrl: '',
      signatureUrl: '',
    },
  });

  const onSubmit = async (data: CompanyFormData) => {
    setLoading(true);
    try {
      await dispatch(createCompany(data)).unwrap();
      await refreshCompanies();
      toast({ title: 'Success', description: 'Company created successfully!' });
      router.push('/dashboard');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to create company',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const nextStep = async () => {
    const currentFields = steps[currentStep - 1].fields as any[];
    const isValid = await trigger(currentFields);
    if (isValid) {
      setCurrentStep((prev) => Math.min(prev + 1, 5));
    }
  };

  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 1));

  const getFieldError = (field: string) => {
    return (errors as any)[field]?.message;
  };

  const InputField = ({ label, field, type = 'text', required = false, placeholder = '' }: {
    label: string;
    field: string;
    type?: string;
    required?: boolean;
    placeholder?: string;
  }) => {
    const error = getFieldError(field);
    return (
      <div className="space-y-1.5">
        <Label htmlFor={field} className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
          {label} {required && <span className="text-red-500">*</span>}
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
          <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
            <AlertCircle className="w-3 h-3" />
            {error}
          </p>
        )}
      </div>
    );
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Company Name" field="name" required placeholder="e.g., Acme Corporation" />
            <InputField label="Legal Name" field="legalName" placeholder="Full legal entity name" />
            <InputField label="Display Name" field="displayName" placeholder="Short display name" />
            <InputField label="Email" field="email" type="email" placeholder="company@example.com" />
            <InputField label="Phone" field="phone" type="tel" placeholder="+91 98765 43210" />
            <InputField label="Website" field="website" placeholder="https://example.com" />
          </div>
        );
      case 2:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <InputField label="Address Line 1" field="addressLine1" placeholder="Street address" />
            </div>
            <div className="md:col-span-2">
              <InputField label="Address Line 2" field="addressLine2" placeholder="Apartment, suite, etc." />
            </div>
            <InputField label="City" field="city" placeholder="Mumbai" />
            <InputField label="State" field="state" placeholder="Maharashtra" />
            <InputField label="PIN Code" field="zipcode" placeholder="400001" />
            <InputField label="Country" field="country" placeholder="India" />
          </div>
        );
      case 3:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="GSTIN" field="gstin" placeholder="22AAAAA0000A1Z5" />
            <InputField label="PAN Number" field="pan" placeholder="AAAAA0000A" />
            <InputField label="CIN" field="cin" placeholder="Company Identification Number" />
            <InputField label="TAN" field="tan" placeholder="AAAA00000A" />
            <div className="md:col-span-2">
              <InputField label="Place of Supply" field="placeOfSupply" placeholder="State for GST purposes" />
            </div>
          </div>
        );
      case 4:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Bank Name" field="bankName" placeholder="State Bank of India" />
            <InputField label="Account Holder Name" field="accountHolder" placeholder="Account holder name" />
            <InputField label="Account Number" field="accountNumber" placeholder="1234567890123456" />
            <InputField label="IFSC Code" field="ifscCode" placeholder="SBIN0001234" />
            <div className="md:col-span-2">
              <InputField label="UPI ID" field="upiId" placeholder="company@upi" />
            </div>
          </div>
        );
      case 5:
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Base Currency" field="baseCurrency" placeholder="INR" />
            <div className="space-y-1.5">
              <Label htmlFor="fyStartMonth" className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                Financial Year Start Month
              </Label>
              <select
                id="fyStartMonth"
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
            <div className="md:col-span-2">
              <InputField label="Industry Type" field="industryType" placeholder="e.g., Technology, Manufacturing" />
            </div>

            {/* Toggle switches */}
            <div className="md:col-span-2 flex flex-wrap gap-6 pt-2">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('enableGst')}
                  className="w-5 h-5 rounded border-gray-300 text-[#0078d4] focus:ring-[#0078d4]"
                />
                <span className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                  Enable GST
                </span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('enableTds')}
                  className="w-5 h-5 rounded border-gray-300 text-[#0078d4] focus:ring-[#0078d4]"
                />
                <span className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                  Enable TDS
                </span>
              </label>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  // Count errors for current step
  const currentStepErrors = steps[currentStep - 1].fields.filter(f => (errors as any)[f]).length;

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
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className={cn("h-8", isDark ? "text-gray-400 hover:text-white hover:bg-[#2d3136]" : "")}
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              Back
            </Button>
            <div className={cn("h-5 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
            <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
              Create Company
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <CompanySwitcher />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto">
            {/* Stepper */}
            <div className="mb-8">
              <div className="flex items-center justify-between">
                {steps.map((step, index) => {
                  const stepErrors = step.fields.filter(f => (errors as any)[f]).length;
                  return (
                    <div key={step.id} className="flex items-center">
                      <div
                        className={cn(
                          "flex items-center cursor-pointer",
                          currentStep >= step.id ? "opacity-100" : "opacity-50"
                        )}
                        onClick={() => setCurrentStep(step.id)}
                      >
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center transition-all relative",
                          currentStep > step.id
                            ? "bg-[#0078d4] text-white"
                            : currentStep === step.id
                              ? "bg-[#0078d4] text-white"
                              : isDark ? "bg-[#2d3136] text-gray-400" : "bg-gray-100 text-gray-400"
                        )}>
                          {currentStep > step.id ? (
                            <Check className="w-5 h-5" />
                          ) : (
                            <step.icon className="w-5 h-5" />
                          )}
                          {stepErrors > 0 && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                              {stepErrors}
                            </span>
                          )}
                        </div>
                        <div className="ml-3 hidden md:block">
                          <p className={cn(
                            "text-sm font-medium",
                            currentStep === step.id
                              ? (isDark ? "text-white" : "text-gray-900")
                              : (isDark ? "text-gray-400" : "text-gray-500")
                          )}>
                            {step.title}
                          </p>
                          <p className={cn(
                            "text-xs",
                            isDark ? "text-gray-500" : "text-gray-400"
                          )}>
                            {step.description}
                          </p>
                        </div>
                      </div>
                      {index < steps.length - 1 && (
                        <div className={cn(
                          "w-12 h-0.5 mx-2",
                          currentStep > step.id
                            ? "bg-[#0078d4]"
                            : isDark ? "bg-[#2d3136]" : "bg-gray-200"
                        )} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Form Card */}
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className={cn(
                "rounded-xl border p-6 mb-6",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
              )}>
                <div className="flex items-center gap-3 mb-6">
                  {(() => {
                    const StepIcon = steps[currentStep - 1].icon;
                    return (
                      <div className="w-10 h-10 rounded-lg bg-[#0078d4]/10 flex items-center justify-center">
                        <StepIcon className="w-5 h-5 text-[#0078d4]" />
                      </div>
                    );
                  })()}
                  <div>
                    <h2 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                      {steps[currentStep - 1].title}
                    </h2>
                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                      {steps[currentStep - 1].description}
                    </p>
                  </div>
                  {currentStepErrors > 0 && (
                    <div className="ml-auto flex items-center gap-1.5 text-red-500 text-sm">
                      <AlertCircle className="w-4 h-4" />
                      {currentStepErrors} error{currentStepErrors > 1 ? 's' : ''}
                    </div>
                  )}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStep}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                  >
                    {renderStepContent()}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Navigation Buttons */}
              <div className="flex justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={prevStep}
                  disabled={currentStep === 1}
                  className={cn(
                    "h-10",
                    isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : ""
                  )}
                >
                  Previous
                </Button>

                {currentStep < 5 ? (
                  <Button
                    type="button"
                    onClick={nextStep}
                    className="h-10 bg-[#0078d4] hover:bg-[#106ebe] text-white"
                  >
                    Continue
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-10 bg-[#0078d4] hover:bg-[#106ebe] text-white"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 mr-1.5" />
                        Create Company
                      </>
                    )}
                  </Button>
                )}
              </div>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
