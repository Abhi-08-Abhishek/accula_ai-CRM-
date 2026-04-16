'use client';

import { useState, useEffect } from 'react';
import EnquiryFormModal from '@/components/EnquiryFormModal';
import ReviewSection from '@/components/landing/ReviewSection';
import FeatureBannerSlider from '@/components/landing/FeatureBannerSlider';
import {
  featureIconMap,
  capabilityIconMap,
  ChatbotIcon,
  SmartCallingIcon,
  PortalsIcon,
  TeamIcon,
  GSTIcon,
  BankingIcon,
  InventoryIcon,
  ReceivablesIcon,
  PayablesIcon,
  ReportsIcon
} from '@/components/landing/LandingIcons';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Zap,
  TrendingUp,
  Check,
  Sparkles,
  ChevronDown,
  Star,
  Phone,
  Loader2,
  Play,
  CheckCircle2,
  ChevronRight,
  Menu,
  X,
  Bot,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchPlans, selectPlans, selectIsLoading } from "@/store/slices/subscriptionSlice";

interface DisplayPlan {
  id: string;
  name: string;
  price: number;
  period: string;
  description: string;
  features: string[];
  cta: string;
  popular: boolean;
  highlight?: string;
}

// Zoho-style Growth Features - Enhanced with Custom SVG Icons
const growthFeatures = [
  { id: 'chatbot', IconComponent: ChatbotIcon, title: "AI Chatbot Assistant", desc: "Ask natural questions like 'What's my revenue this month?' and get instant AI-powered answers from your data.", color: "text-cyan-600", bg: "bg-cyan-50" },
  { id: 'calling', IconComponent: SmartCallingIcon, title: "AI Smart Calling", desc: "Send payment reminders via Voice Call, SMS, WhatsApp, or Email. Bulk schedule or auto-trigger calls with AI insights.", color: "text-rose-600", bg: "bg-rose-50" },
  { id: 'portals', IconComponent: PortalsIcon, title: "Dedicated Portals", desc: "Self-service portals for Customers, Vendors, and Employees. They can view invoices, submit bills, and track payments.", color: "text-purple-600", bg: "bg-purple-50" },
  { id: 'teams', IconComponent: TeamIcon, title: "Team Management", desc: "Create teams, add employees, and assign granular role-based permissions. Full control over who sees what.", color: "text-indigo-600", bg: "bg-indigo-50" },
  { id: 'gst', IconComponent: GSTIcon, title: "GST Compliance", desc: "Generate e-invoices, e-Way bills, and delivery challans. Calculate liabilities automatically, and file tax returns.", color: "text-red-600", bg: "bg-red-50" },
  { id: 'banking', IconComponent: BankingIcon, title: "Connected Banking", desc: "Fetch bank feeds, categorize entries automatically, and reconcile them effortlessly with AI insights.", color: "text-blue-600", bg: "bg-blue-50" },
  { id: 'inventory', IconComponent: InventoryIcon, title: "Smart Inventory", desc: "Track stock in real-time with AI-powered low stock alerts and automatic replenishment suggestions.", color: "text-orange-600", bg: "bg-orange-50" },
];

// Capabilities like Zoho's "Do it all" - Enhanced with Custom SVG Icons
const capabilities = [
  { id: 'receivables', IconComponent: ReceivablesIcon, title: "Receivables", desc: "Raise tax-compliant, professional invoices and quotes in no time.", details: ["Professional invoices & quotes", "AI Smart Calling reminders", "Online payment links", "Customer Portal access"], color: "bg-blue-500" },
  { id: 'payables', IconComponent: PayablesIcon, title: "Payables", desc: "Track vendor bills and manage expenses efficiently.", details: ["Vendor bill tracking", "Vendor Portal for submissions", "Recurring expenses", "Bank reconciliation"], color: "bg-green-500" },
  { id: 'portals', IconComponent: PortalsIcon, title: "Portals & Teams", desc: "Dedicated self-service portals for all your stakeholders.", details: ["Customer Portal", "Vendor Portal", "Employee Management", "Role-based permissions"], color: "bg-purple-500" },
  { id: 'inventory', IconComponent: InventoryIcon, title: "Inventory", desc: "Track your inventory with automatic stock updates and alerts.", details: ["Real-time stock tracking", "Low stock AI alerts", "Auto replenishment", "Product catalog"], color: "bg-orange-500" },
  { id: 'reports', IconComponent: ReportsIcon, title: "Reports", desc: "Get AI-powered actionable insights on cash flow, taxes, and profit.", details: ["Cash flow reports", "GST summaries", "P&L statements", "AI forecasting"], color: "bg-red-500" },
];

// Stats - Updated with more impressive numbers
const stats = [
  { value: "50,000+", label: "Invoices Generated" },
  { value: "₹100Cr+", label: "Transactions Tracked" },
  { value: "10,000+", label: "Happy Businesses" },
  { value: "4 Channels", label: "Call · SMS · WhatsApp · Email" },
];

// FAQ
const faqs = [
  { q: "Is Accula GST compliant?", a: "Yes! Fully compliant with Indian GST regulations. Auto-calculate all taxes, generate e-invoices, e-Way bills, and file GSTR reports directly." },
  { q: "Can I import data from Tally or Excel?", a: "Absolutely! Import from Excel, CSV files, or bank statements. Direct bank integration for automatic transaction imports." },
  { q: "How does the AI Assistant work?", a: "Ask natural questions like 'What's my revenue this month?' or 'Show pending invoices' and get instant, accurate answers." },
  { q: "Is my financial data secure?", a: "Bank-grade 256-bit encryption, regular backups, and full data protection compliance. Your data is never shared with third parties." },
  { q: "What payment methods do you accept?", a: "All major cards, UPI, Net Banking, and digital wallets through our secure Razorpay integration." },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const reduxPlans = useAppSelector(selectPlans);
  const plansLoading = useAppSelector(selectIsLoading);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [subscribeLoading, setSubscribeLoading] = useState<string | null>(null);
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [plans, setPlans] = useState<DisplayPlan[]>([]);
  const [activeCapability, setActiveCapability] = useState(0);
  const [activeFeature, setActiveFeature] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => { dispatch(fetchPlans()); }, [dispatch]);

  useEffect(() => {
    if (reduxPlans?.length > 0) {
      const displayPlans: DisplayPlan[] = reduxPlans
        .filter((p: any) => [0, 499, 999].includes(p.price))
        .map((p: any) => ({
          id: p.id || p.name.toLowerCase().replace(/\s+/g, ''),
          name: p.displayName || p.name,
          price: p.price,
          period: p.billingCycle?.toLowerCase() === 'yearly' ? '/year' : '/month',
          description: p.description || 'Perfect for growing businesses',
          features: [
            p.maxInvoices === null ? 'Unlimited invoices' : `${p.maxInvoices} invoices/month`,
            `${p.maxCompanies || 1} ${p.maxCompanies === 1 ? 'organization' : 'organizations'}`,
            p.maxUsers ? `${p.maxUsers} users` : '1 user',
            '✓ AI Chatbot Assistant', '✓ Smart Calling (4 Channels)', '✓ Customer & Vendor Portals'
          ],
          cta: p.price === 0 ? 'Start Free Trial' : 'Get Started',
          popular: p.price === 499,
          highlight: p.price === 0 ? 'No credit card required' : undefined,
        }))
        .sort((a: DisplayPlan, b: DisplayPlan) => a.price - b.price);
      setPlans(displayPlans);
    }
  }, [reduxPlans]);

  useEffect(() => { if (!loading && user) router.push('/dashboard'); }, [user, loading, router]);

  const handleSubscribe = (planId: string) => {
    setSubscribeLoading(planId);
    router.push(planId === 'trial' ? '/signup' : `/signup?plan=${planId}`);
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-white">
      <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (user) return null;

  return (
    <div className="min-h-screen bg-white text-gray-900">

      {/* ==================== TOP BANNER ==================== */}
      <div className="bg-gray-900 text-white py-2.5 text-center text-sm">
        <span className="text-amber-400 font-medium">✨ Special Offer:</span> Get 30 days free trial on all plans!
        <Link href="/signup" className="ml-2 underline hover:no-underline">Try Now →</Link>
      </div>

      {/* ==================== HEADER (Zoho Yellow Style) ==================== */}
      <header className="sticky top-0 z-50 bg-amber-400 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-3">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 bg-gray-900 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                <span className="text-amber-400 font-bold text-xl">A</span>
              </div>
              <div>
                <span className="font-bold text-xl text-gray-900">Accula</span>
                <p className="text-[10px] text-gray-700 font-medium hidden sm:block">by Makhija Quantum AI</p>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-8">
              {[
                { name: 'Features', href: '#features' },
                { name: 'Capabilities', href: '#capabilities' },
                { name: 'Pricing', href: '#pricing' },
                { name: 'FAQ', href: '#faq' },
              ].map((item) => (
                <a key={item.name} href={item.href} className="text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors">{item.name}</a>
              ))}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" className="hidden sm:flex text-gray-800 hover:bg-amber-300" onClick={() => setShowEnquiryModal(true)}>
                <Phone className="w-4 h-4 mr-1.5" />Contact for Customization
              </Button>
              <Link href="/login" className="hidden sm:block">
                <Button variant="ghost" size="sm" className="text-gray-800 hover:bg-amber-300">Sign In</Button>
              </Link>
              <Link href="/signup">
                <Button size="sm" className="bg-gray-900 text-white hover:bg-gray-800 shadow-md font-medium">
                  Try Free <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
              <button className="lg:hidden p-2 text-gray-800" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {/* Mobile Menu */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="lg:hidden overflow-hidden">
                <nav className="py-4 space-y-2 border-t border-amber-500/30 mt-3">
                  {['Features', 'Capabilities', 'Pricing', 'FAQ'].map((item) => (
                    <a key={item} href={`#${item.toLowerCase()}`} className="block py-2 text-gray-800 font-medium" onClick={() => setMobileMenuOpen(false)}>{item}</a>
                  ))}
                </nav>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* ==================== FEATURE BANNER SLIDER ==================== */}
      <FeatureBannerSlider />

      {/* ==================== HERO SECTION ==================== */}
      <section className="bg-gradient-to-b from-amber-50 via-white to-white py-20 lg:py-28 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left Content */}
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <Badge className="mb-6 bg-amber-100 text-amber-800 border-amber-200 text-sm px-4 py-1.5 font-medium">
                <Sparkles className="w-4 h-4 mr-2" />Trusted by 10,000+ Indian Businesses
              </Badge>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-[1.1] mb-6 tracking-tight">
                AI-Powered Accounting with{' '}
                <span className="text-amber-600">Smart Calling & Portals</span>
              </h1>

              <p className="text-lg lg:text-xl text-gray-600 mb-8 leading-relaxed max-w-xl">
                Send payment reminders via <strong>Call, SMS, WhatsApp</strong>. Give customers & vendors their own portals.
                <span className="font-medium text-gray-700"> India's most comprehensive business finance platform.</span>
              </p>

              <div className="flex flex-col sm:flex-row gap-4 mb-8">
                <Link href="/signup">
                  <Button size="lg" className="w-full sm:w-auto bg-amber-500 hover:bg-amber-600 text-gray-900 font-bold px-8 py-6 text-lg shadow-lg hover:shadow-xl transition-all">
                    Start Free Trial <ArrowRight className="ml-2 w-5 h-5" />
                  </Button>
                </Link>
                <Button size="lg" variant="outline" className="w-full sm:w-auto border-gray-300 text-gray-700 px-8 py-6 text-lg hover:bg-gray-50">
                  <Play className="w-5 h-5 mr-2 fill-current" />Watch Demo
                </Button>
              </div>

              <div className="flex flex-wrap gap-6 text-sm text-gray-500">
                {['AI Smart Calling', 'Customer & Vendor Portals', 'Team Management'].map((item, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    <span className="font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right - Dashboard Preview */}
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.2 }} className="relative">
              <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                <div className="bg-gray-900 px-6 py-4 flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span className="ml-4 text-gray-400 text-sm">Accula Dashboard</span>
                </div>

                <div className="p-6 bg-gray-50">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <p className="text-sm text-gray-500">Total Revenue (FY 2024-25)</p>
                      <p className="text-3xl font-bold text-gray-900">₹12,45,890</p>
                    </div>
                    <Badge className="bg-green-100 text-green-700 border-green-200 font-medium">
                      <TrendingUp className="w-4 h-4 mr-1" />+23.5%
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    {[
                      { label: 'Invoices Sent', value: '156', color: 'blue' },
                      { label: 'Pending Amount', value: '₹2.4L', color: 'orange' },
                      { label: 'GST Collected', value: '₹1.8L', color: 'green' },
                      { label: 'Net Profit', value: '₹8.2L', color: 'purple' }
                    ].map((stat, i) => (
                      <div key={i} className="p-4 rounded-xl bg-white border border-gray-100 shadow-sm">
                        <div className={`w-2 h-2 rounded-full bg-${stat.color}-500 mb-2`} />
                        <p className="text-xs text-gray-500">{stat.label}</p>
                        <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="h-28 bg-white rounded-xl p-4 border border-gray-100">
                    <div className="flex items-end justify-between h-full gap-1.5">
                      {[35, 50, 40, 65, 45, 70, 80, 60, 75, 50, 85, 90].map((h, i) => (
                        <motion.div key={i} initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ delay: 0.5 + i * 0.05, duration: 0.4 }}
                          className="flex-1 bg-gradient-to-t from-amber-500 to-amber-400 rounded-t hover:from-amber-600 hover:to-amber-500 transition-colors cursor-pointer"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating Cards */}
              <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }}
                className="absolute -left-6 top-1/3 bg-white rounded-xl shadow-xl border border-gray-100 p-4 hidden lg:block"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <Check className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Payment Received</p>
                    <p className="font-bold text-gray-900">₹45,000</p>
                  </div>
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 }}
                className="absolute -right-4 bottom-1/4 bg-white rounded-xl shadow-xl border border-gray-100 p-4 hidden lg:block"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <Bot className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">AI Insight</p>
                    <p className="font-bold text-gray-900">Revenue ↗ 23%</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ==================== STATS STRIP ==================== */}
      <section className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 py-14 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(251,191,36,0.1),transparent_40%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_50%,rgba(251,191,36,0.05),transparent_40%)]" />

        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {stats.map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, type: "spring" }}
                className="relative group"
              >
                {/* Hover glow effect */}
                <div className="absolute inset-0 bg-amber-500/0 group-hover:bg-amber-500/10 rounded-xl transition-all duration-300" />

                <p className="text-3xl md:text-5xl font-extrabold bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 bg-clip-text text-transparent mb-2 relative z-10">
                  {stat.value}
                </p>
                <p className="text-gray-400 text-sm font-medium relative z-10">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== FEATURES (Engineered to Unlock) ==================== */}
      <section id="features" className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-blue-50 text-blue-700 border-blue-200 font-medium">
              <Zap className="w-3 h-3 mr-1" />Powerful Platform
            </Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Engineered to Unlock Business Growth</h2>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">Everything you need to manage your business finances efficiently</p>
          </div>

          {/* Feature Tabs with Icons */}
          <div className="flex flex-wrap justify-center gap-3 mb-12">
            {growthFeatures.map((feature, i) => {
              const IconComp = feature.IconComponent;
              return (
                <button key={feature.id} onClick={() => setActiveFeature(i)}
                  className={`px-4 py-2.5 rounded-full text-sm font-semibold transition-all flex items-center gap-2 ${activeFeature === i
                    ? 'bg-amber-500 text-gray-900 shadow-lg scale-105'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:scale-102'}`}
                >
                  <span className={`w-5 h-5 ${activeFeature === i ? 'text-gray-900' : feature.color}`}><IconComp className="w-5 h-5" /></span>
                  <span className="hidden sm:inline">{feature.title}</span>
                </button>
              );
            })}
          </div>

          {/* Active Feature */}
          <motion.div key={activeFeature} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="bg-gray-50 rounded-2xl p-8 lg:p-12 border border-gray-100"
          >
            <div className="grid lg:grid-cols-2 gap-8 items-center">
              <div>
                <div className={`w-16 h-16 ${growthFeatures[activeFeature].bg} rounded-2xl flex items-center justify-center mb-6 ${growthFeatures[activeFeature].color}`}>
                  {(() => { const IconComp = growthFeatures[activeFeature].IconComponent; return <IconComp className="w-10 h-10" />; })()}
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-4">{growthFeatures[activeFeature].title}</h3>
                <p className="text-gray-600 text-lg leading-relaxed">{growthFeatures[activeFeature].desc}</p>
              </div>

              {/* Enhanced Visual with gradient and animation */}
              <div className="relative bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-2xl p-8 shadow-xl overflow-hidden min-h-[280px] flex flex-col items-center justify-center">
                {/* Background pattern */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(251,191,36,0.1),transparent_70%)]" />
                <div className="absolute top-4 left-4 flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400" />
                  <div className="w-3 h-3 rounded-full bg-green-400" />
                </div>

                {/* Floating icon with glow */}
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                  className="relative z-10"
                >
                  <div className="absolute inset-0 bg-amber-500/30 rounded-full blur-2xl scale-150" />
                  {(() => { const IconComp = growthFeatures[activeFeature].IconComponent; return <div className="w-28 h-28 text-amber-400 relative z-10"><IconComp className="w-full h-full" /></div>; })()}
                </motion.div>

                {/* Feature name */}
                <p className="mt-4 text-white/80 font-medium text-sm relative z-10">{growthFeatures[activeFeature].title}</p>

                {/* Decorative elements */}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ==================== CAPABILITIES (Do it all) ==================== */}
      <section id="capabilities" className="py-24 bg-amber-50">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Do it all, and then some more!</h2>
            <p className="text-gray-600 text-lg">Complete business management in one powerful platform</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
            {capabilities.map((cap, i) => {
              const IconComp = cap.IconComponent;
              return (
                <button key={cap.id} onClick={() => setActiveCapability(i)}
                  className={`p-4 rounded-xl text-center transition-all ${activeCapability === i
                    ? 'bg-amber-500 text-gray-900 shadow-lg scale-105'
                    : 'bg-white border border-gray-200 hover:border-amber-300 hover:shadow-md'}`}
                >
                  <div className={`w-10 h-10 mx-auto mb-2 ${activeCapability === i ? 'text-gray-900' : 'text-amber-600'}`}>
                    <IconComp className="w-full h-full" />
                  </div>
                  <p className="font-semibold text-sm">{cap.title}</p>
                </button>
              );
            })}
          </div>

          <motion.div key={activeCapability} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100"
          >
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">{capabilities[activeCapability].title}</h3>
                <p className="text-gray-600 text-lg mb-6">{capabilities[activeCapability].desc}</p>
                <ul className="space-y-3">
                  {capabilities[activeCapability].details.map((item, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }} className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                      <span className="text-gray-700">{item}</span>
                    </motion.li>
                  ))}
                </ul>
                <Link href="#pricing">
                  <Button className="mt-6 bg-amber-500 hover:bg-amber-600 text-gray-900 font-medium">
                    Explore Features <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-8 flex items-center justify-center min-h-[200px]">
                {(() => { const IconComp = capabilities[activeCapability].IconComponent; return <div className="w-32 h-32 text-amber-300"><IconComp className="w-full h-full" /></div>; })()}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ==================== PRICING ==================== */}
      <section id="pricing" className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-green-50 text-green-700 border-green-200 font-medium">
              <Sparkles className="w-3 h-3 mr-1" />Simple Pricing
            </Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">The perfect balance of features and affordability</h2>
            <p className="text-gray-600 text-lg">Start free, upgrade as you grow</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {plansLoading ? (
              <div className="col-span-3 flex justify-center py-16">
                <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              </div>
            ) : plans.length === 0 ? (
              <div className="col-span-3 text-center py-16 text-gray-500">Loading plans...</div>
            ) : (
              plans.map((plan, i) => (
                <motion.div key={plan.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                  className={`relative rounded-2xl overflow-hidden ${plan.popular ? 'border-2 border-amber-500 shadow-xl' : 'border border-gray-200 shadow-sm'} bg-white`}
                >
                  {plan.popular && (
                    <div className="bg-amber-500 text-gray-900 text-center py-2.5 font-semibold text-sm">
                      <Star className="w-4 h-4 inline mr-1 fill-current" />MOST POPULAR
                    </div>
                  )}
                  <div className="p-6">
                    <h3 className="text-xl font-bold text-gray-900 mb-1">{plan.name}</h3>
                    <p className="text-gray-500 text-sm mb-6">{plan.description}</p>

                    <div className="mb-6">
                      <span className="text-5xl font-bold text-gray-900">{plan.price === 0 ? 'Free' : `₹${plan.price}`}</span>
                      <span className="text-gray-500 text-lg">{plan.period}</span>
                    </div>

                    {plan.highlight && (
                      <p className="text-green-600 text-sm mb-4 flex items-center gap-1 font-medium">
                        <CheckCircle2 className="w-4 h-4" />{plan.highlight}
                      </p>
                    )}

                    <ul className="space-y-3 mb-8">
                      {plan.features.map((f, j) => (
                        <li key={j} className="flex items-start gap-2 text-sm">
                          <Check className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                          <span className="text-gray-600">{f}</span>
                        </li>
                      ))}
                    </ul>

                    <Button onClick={() => handleSubscribe(plan.id)} disabled={subscribeLoading === plan.id}
                      className={`w-full py-6 text-base font-semibold ${plan.popular
                        ? 'bg-amber-500 hover:bg-amber-600 text-gray-900 shadow-lg'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-900'}`}
                    >
                      {subscribeLoading === plan.id ? 'Processing...' : plan.cta}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ==================== COMPARISON TABLE ==================== */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <Badge className="mb-4 bg-purple-50 text-purple-700 border-purple-200 font-medium">
              <TrendingUp className="w-3 h-3 mr-1" />Why Choose Accula?
            </Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">How We Compare</h2>
            <p className="text-gray-600">See why businesses are switching to Accula</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="py-4 px-4 text-left text-gray-600 font-semibold">Feature</th>
                  <th className="py-4 px-4 text-center">
                    <span className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-800 rounded-full font-bold">
                      Accula
                    </span>
                  </th>
                  <th className="py-4 px-4 text-center text-gray-500">Tally</th>
                  <th className="py-4 px-4 text-center text-gray-500">Zoho Books</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { feature: 'AI Chatbot Assistant', accula: true, tally: false, zoho: false },
                  { feature: 'Smart Calling (Voice/SMS/WhatsApp)', accula: true, tally: false, zoho: false },
                  { feature: 'Customer Portal', accula: true, tally: false, zoho: true },
                  { feature: 'Vendor Portal', accula: true, tally: false, zoho: true },
                  { feature: 'Employee Management', accula: true, tally: true, zoho: true },
                  { feature: 'GST E-Invoicing', accula: true, tally: true, zoho: true },
                  { feature: 'AI-Powered Reports', accula: true, tally: false, zoho: false },
                  { feature: 'Cloud-Based', accula: true, tally: false, zoho: true },
                ].map((row, i) => (
                  <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-gray-700 font-medium">{row.feature}</td>
                    <td className="py-3 px-4 text-center">
                      {row.accula ? <CheckCircle2 className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-5 h-5 text-gray-300 mx-auto" />}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {row.tally ? <Check className="w-5 h-5 text-gray-400 mx-auto" /> : <X className="w-5 h-5 text-gray-300 mx-auto" />}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {row.zoho ? <Check className="w-5 h-5 text-gray-400 mx-auto" /> : <X className="w-5 h-5 text-gray-300 mx-auto" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ==================== FAQ ==================== */}
      <section id="faq" className="py-24 bg-gray-50">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
            <p className="text-gray-600">Got questions? We've got answers.</p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm"
              >
                <button onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <span className="font-medium text-gray-900 pr-4">{faq.q}</span>
                  <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform flex-shrink-0 ${expandedFaq === i ? 'rotate-180 text-amber-500' : ''}`} />
                </button>
                <AnimatePresence>
                  {expandedFaq === i && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="px-6 pb-5 text-gray-600 border-t border-gray-100 pt-4">{faq.a}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== CTA ==================== */}
      <section className="py-20 bg-gradient-to-r from-amber-500 via-amber-400 to-orange-400 relative overflow-hidden">
        {/* Floating background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-10 left-10 w-20 h-20 bg-white/10 rounded-full blur-xl" />
          <div className="absolute bottom-10 right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
          <div className="absolute top-1/2 left-1/4 w-16 h-16 bg-white/5 rounded-full blur-lg" />
        </div>

        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          {/* Urgency Badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-full text-sm font-bold mb-6 shadow-lg"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            Limited Time: 30 Days Free Trial
            <span className="animate-pulse">🔥</span>
          </motion.div>

          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">Ready to transform your business accounting?</h2>
          <p className="text-gray-800 text-lg mb-8 max-w-2xl mx-auto">Join 10,000+ Indian businesses using Accula's AI-powered platform with Smart Calling, Dedicated Portals, and AI Chatbot.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link href="/signup">
              <Button size="lg" className="bg-gray-900 text-white hover:bg-gray-800 px-8 py-6 text-lg shadow-xl font-bold">
                Start Your Free Trial <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" className="border-gray-900 text-gray-900 hover:bg-amber-300 px-8 py-6 text-lg font-semibold" onClick={() => setShowEnquiryModal(true)}>
              <Phone className="w-4 h-4 mr-2" /> Contact Sales
            </Button>
          </div>

          {/* Trust indicators */}
          <div className="flex flex-wrap justify-center gap-6 mt-8 text-sm text-gray-800">
            <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-green-700" /> No credit card required</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-green-700" /> Setup in 2 minutes</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-green-700" /> Cancel anytime</span>
          </div>
        </div>
      </section>

      {/* ==================== REVIEWS ==================== */}
      <ReviewSection />

      {/* ==================== FOOTER ==================== */}
      <footer className="bg-gray-900 text-gray-400">
        <div className="max-w-6xl mx-auto px-6 py-16">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
            <div className="sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                  <span className="text-gray-900 font-bold text-xl">A</span>
                </div>
                <div>
                  <span className="text-xl font-bold text-white">Accula</span>
                  <p className="text-xs text-gray-500">by Makhija Quantum AI</p>
                </div>
              </div>
              <p className="text-gray-500 text-sm leading-relaxed">India's smartest GST accounting software for growing businesses. Simplify finances, automate GST, grow faster.</p>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-white transition-colors">Pricing</a></li>
                <li><a href="#capabilities" className="hover:text-white transition-colors">Capabilities</a></li>
                <li><a href="#faq" className="hover:text-white transition-colors">FAQ</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4">Features</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#features" className="hover:text-white transition-colors">AI Chatbot</a></li>
                <li><a href="#features" className="hover:text-white transition-colors">Smart Calling</a></li>
                <li><a href="#features" className="hover:text-white transition-colors">Customer Portal</a></li>
                <li><a href="#features" className="hover:text-white transition-colors">Vendor Portal</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-sm">
                <li><button onClick={() => setShowEnquiryModal(true)} className="hover:text-white transition-colors">Contact Us</button></li>
                <li><a href="#faq" className="hover:text-white transition-colors">Help Center</a></li>
                <li><a href="/privacy" className="hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="/terms" className="hover:text-white transition-colors">Terms of Service</a></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-gray-500 text-sm">© 2026 Makhija Quantum AI. All rights reserved.</p>
            <Badge className="bg-gray-800 text-gray-300 border-gray-700">Made in India 🇮🇳</Badge>
          </div>
        </div>
      </footer>

      {/* ==================== FLOATING BOOK DEMO BUTTON ==================== */}
      <motion.button
        onClick={() => setShowEnquiryModal(true)}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 2 }}
        className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-5 py-3 rounded-full shadow-2xl hover:bg-amber-500 hover:text-gray-900 transition-all flex items-center gap-2 font-semibold group"
      >
        <Phone className="w-4 h-4 group-hover:animate-pulse" />
        <span className="hidden sm:inline">Book a Demo</span>
      </motion.button>

      <EnquiryFormModal isOpen={showEnquiryModal} onClose={() => setShowEnquiryModal(false)} />
    </div >
  );
}
