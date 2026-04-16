'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/use-toast';
import Link from 'next/link';
import { Loader2, Mail, Lock, User, Building2, ArrowRight, Sparkles, Check, Crown, Eye, EyeOff, Shield, CheckCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAppDispatch } from '@/store/hooks';
import { createCompany } from '@/store/slices/companySlice';
import { activateTrialThunk } from '@/store/slices/subscriptionSlice';
import { cn } from '@/lib/utils';

const planNames: Record<string, { name: string; color: string; price: string }> = {
  trial: { name: 'Free Trial', color: 'bg-emerald-500', price: '30 days free' },
  standard: { name: 'Standard', color: 'bg-[#0078d4]', price: '₹499/month' },
  pro: { name: 'Pro', color: 'bg-violet-600', price: '₹999/month' },
};

function SignupContent() {
  const [step, setStep] = useState<'account' | 'company'>('account');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  const { register, refreshCompanies, setActiveCompany } = useAuth();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const selectedPlan = searchParams.get('plan') || 'trial';
  const planInfo = planNames[selectedPlan] || planNames.trial;

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms) {
      toast({ title: 'Terms Required', description: 'Please agree to the terms and conditions', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      await register(name, email, password);
      toast({ title: 'Account Created!', description: 'Now let\'s set up your company.', variant: 'success' });
      setStep('company');
    } catch (error: any) {
      toast({ title: 'Registration Failed', description: error?.response?.data?.message || error?.message || 'Failed to create account', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      toast({ title: 'Company Name Required', description: 'Please enter your company name.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      // @ts-ignore
      const newCompany = await dispatch(createCompany({ name: companyName.trim(), gstin: gstin.trim() || undefined })).unwrap();
      await refreshCompanies();
      setActiveCompany(newCompany);
      if (selectedPlan === 'trial') {
        try {
          await dispatch(activateTrialThunk({ planType: 'FreeTrial', companyId: newCompany.id || newCompany._id, companyName: companyName.trim() })).unwrap();
        } catch (trialError) { }
        toast({ title: '🎉 Welcome to Accula!', description: 'Your 30-day free trial has started.', variant: 'success' });
        router.push('/dashboard');
      } else {
        toast({ title: 'Company Created!', description: 'Redirecting to payment...', variant: 'success' });
        router.push(`/subscription/checkout?plan=${selectedPlan}`);
      }
    } catch (error: any) {
      toast({ title: 'Failed to Create Company', description: error?.response?.data?.message || 'Something went wrong', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex overflow-hidden">
      {/* Left Panel - Animated Branding */}
      <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0078d4] via-[#005a9e] to-[#003d6d] animate-gradient-shift" />
        <div className="absolute inset-0 overflow-hidden">
          <motion.div animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }} className="absolute top-20 left-10 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
          <motion.div animate={{ x: [0, -40, 0], y: [0, 30, 0], scale: [1, 1.2, 1] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }} className="absolute bottom-20 right-10 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
          <motion.div animate={{ x: [0, 20, 0], y: [0, 40, 0] }} transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 2 }} className="absolute top-1/2 left-1/3 w-48 h-48 bg-cyan-400/10 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 p-8 flex flex-col justify-center w-full">
          <div className="max-w-sm mx-auto space-y-5">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">Accula</span>
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-3xl font-bold text-white leading-tight">
              Start Your<br />Financial Journey
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-white/80 text-sm">
              Join thousands of businesses managing finances smarter.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="space-y-2 pt-2">
              {['Unlimited Invoices', 'GST Compliance', 'AI Insights'].map((feature) => (
                <div key={feature} className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-white/90 text-sm">{feature}</span>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Right Panel - Signup Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-[#f4f5f7]">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
          <div className="lg:hidden flex items-center justify-center gap-2 mb-4">
            <div className="w-10 h-10 bg-[#0078d4] rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">Accula</span>
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-5">
            <div className="flex justify-center mb-3">
              <Badge className={`${planInfo.color} text-white px-3 py-1 text-xs`}>
                <Crown className="w-3 h-3 mr-1" />
                {planInfo.name} • {planInfo.price}
              </Badge>
            </div>

            <div className="flex items-center justify-center gap-3 mb-4">
              <div className={cn("flex items-center gap-1.5", step === 'account' ? "text-[#0078d4]" : "text-emerald-600")}>
                <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium", step === 'account' ? "bg-[#0078d4]/10 text-[#0078d4]" : "bg-emerald-100 text-emerald-600")}>
                  {step === 'company' ? <Check className="w-3 h-3" /> : '1'}
                </div>
                <span className="text-xs font-medium">Account</span>
              </div>
              <div className={cn("w-6 h-0.5", step === 'company' ? "bg-[#0078d4]" : "bg-gray-200")} />
              <div className={cn("flex items-center gap-1.5", step === 'company' ? "text-[#0078d4]" : "text-gray-400")}>
                <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium", step === 'company' ? "bg-[#0078d4]/10 text-[#0078d4]" : "bg-gray-100 text-gray-400")}>2</div>
                <span className="text-xs font-medium">Company</span>
              </div>
            </div>

            <div className="text-center mb-4">
              <h2 className="text-lg font-bold text-gray-900">{step === 'account' ? 'Create Your Account' : 'Set Up Your Company'}</h2>
              <p className="text-gray-500 text-xs mt-0.5">{step === 'account' ? 'Get started with Accula' : 'Tell us about your business'}</p>
            </div>

            {step === 'account' ? (
              <form onSubmit={handleAccountSubmit} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="name" className="text-sm font-medium text-gray-700">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input id="name" type="text" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} required className="pl-9 h-9 text-sm border-gray-200 focus:border-[#0078d4]" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="email" className="text-sm font-medium text-gray-700">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input id="email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required className="pl-9 h-9 text-sm border-gray-200 focus:border-[#0078d4]" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="password" className="text-sm font-medium text-gray-700">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input id="password" type={showPassword ? "text" : "password"} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="pl-9 pr-10 h-9 text-sm border-gray-200 focus:border-[#0078d4]" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox id="terms" checked={agreeTerms} onCheckedChange={(checked) => setAgreeTerms(checked as boolean)} />
                  <label htmlFor="terms" className="text-xs text-gray-600 cursor-pointer">
                    I agree to the <Link href="/terms" className="text-[#0078d4] hover:underline">Terms</Link> and <Link href="/privacy" className="text-[#0078d4] hover:underline">Privacy Policy</Link>
                  </label>
                </div>

                <Button type="submit" className="w-full h-9 bg-[#0078d4] hover:bg-[#106ebe] text-white text-sm font-medium" disabled={loading}>
                  {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : <>Continue<ArrowRight className="ml-2 h-4 w-4" /></>}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleCompanySubmit} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="companyName" className="text-sm font-medium text-gray-700">Company Name <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input id="companyName" type="text" placeholder="Acme Industries Pvt Ltd" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required className="pl-9 h-9 text-sm border-gray-200 focus:border-[#0078d4]" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gstin" className="text-sm font-medium text-gray-700">GSTIN <span className="text-gray-400 text-xs">(Optional)</span></Label>
                  <Input id="gstin" type="text" placeholder="22AAAAA0000A1Z5" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} className="h-9 text-sm border-gray-200 focus:border-[#0078d4]" />
                </div>
                <Button type="submit" className="w-full h-9 bg-[#0078d4] hover:bg-[#106ebe] text-white text-sm font-medium" disabled={loading}>
                  {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Setting up...</> : selectedPlan === 'trial' ? <><Sparkles className="mr-2 h-4 w-4" />Start Free Trial</> : <>Continue to Payment<ArrowRight className="ml-2 h-4 w-4" /></>}
                </Button>
              </form>
            )}

            <div className="mt-4 text-center text-xs">
              <span className="text-gray-600">Already have an account? </span>
              <Link href={selectedPlan !== 'trial' ? `/login?plan=${selectedPlan}` : '/login'} className="text-[#0078d4] hover:underline font-medium">Sign in</Link>
            </div>

            {/* Trust Badges */}
            <div className="mt-4 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-center gap-4 text-gray-400">
                <div className="flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  <span className="text-[10px]">256-bit SSL</span>
                </div>
                <div className="flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  <span className="text-[10px]">GDPR Compliant</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <style jsx global>{`
                @keyframes gradient-shift {
                    0%, 100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                .animate-gradient-shift {
                    background-size: 200% 200%;
                    animation: gradient-shift 15s ease infinite;
                }
            `}</style>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="h-screen flex items-center justify-center bg-[#f4f5f7] overflow-hidden"><Loader2 className="w-8 h-8 animate-spin text-[#0078d4]" /></div>}>
      <SignupContent />
    </Suspense>
  );
}
