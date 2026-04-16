'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';

// Custom SVG Icons for professional look
const ReminderIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <rect x="10" y="15" width="60" height="50" rx="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <path d="M25 35 L40 45 L55 35" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="60" cy="20" r="12" fill="#22c55e" />
        <path d="M55 20 L59 24 L66 16" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M20 55 L30 55" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M20 60 L35 60" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

const CustomerPortalIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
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

const VendorPortalIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <rect x="15" y="10" width="50" height="60" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <rect x="22" y="20" width="36" height="8" rx="2" fill="currentColor" fillOpacity="0.4" />
        <rect x="22" y="32" width="28" height="4" rx="2" fill="currentColor" fillOpacity="0.3" />
        <rect x="22" y="40" width="20" height="4" rx="2" fill="currentColor" fillOpacity="0.3" />
        <rect x="22" y="50" width="36" height="12" rx="4" fill="#22c55e" fillOpacity="0.8" />
        <path d="M32 56 L38 56 M42 56 L48 56" stroke="white" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

const TeamIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <circle cx="40" cy="25" r="12" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" />
        <circle cx="20" cy="35" r="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="35" r="8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M15 65 Q40 50 65 65" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <path d="M25 60 Q40 52 55 60" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" />
    </svg>
);

const ChatbotIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <rect x="12" y="15" width="56" height="45" rx="10" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <circle cx="30" cy="38" r="6" fill="#fbbf24" />
        <circle cx="50" cy="38" r="6" fill="#fbbf24" />
        <path d="M32 50 Q40 56 48 50" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M40 60 L40 70 L50 60" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="58" cy="22" r="6" fill="#22c55e" />
        <path d="M56 22 L60 22" stroke="white" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

const AnalyticsIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <rect x="10" y="15" width="60" height="50" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <path d="M20 50 L30 40 L40 45 L55 25" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="55" cy="25" r="4" fill="#22c55e" />
        <rect x="18" y="55" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.4" />
        <rect x="30" y="55" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.4" />
        <rect x="42" y="55" width="8" height="4" rx="1" fill="currentColor" fillOpacity="0.4" />
        <rect x="54" y="55" width="8" height="4" rx="1" fill="#fbbf24" />
    </svg>
);

const InventoryIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <rect x="12" y="20" width="56" height="45" rx="4" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <rect x="20" y="28" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" />
        <rect x="42" y="28" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" />
        <rect x="20" y="46" width="18" height="14" rx="2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" />
        <rect x="42" y="46" width="18" height="14" rx="2" fill="#fbbf24" fillOpacity="0.5" stroke="#fbbf24" strokeWidth="1.5" />
        <path d="M48 53 L51 56 L56 50" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const SecurityIcon = () => (
    <svg viewBox="0 0 80 80" fill="none" className="w-full h-full">
        <path d="M40 10 L65 20 L65 40 Q65 60 40 72 Q15 60 15 40 L15 20 Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
        <path d="M40 25 L55 32 L55 42 Q55 55 40 62 Q25 55 25 42 L25 32 Z" fill="currentColor" fillOpacity="0.3" />
        <path d="M32 42 L38 48 L50 36" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const slides = [
    {
        id: 1,
        title: "Multi-Channel AI Reminders",
        subtitle: "Voice Call • SMS • WhatsApp • Email",
        description: "Send payment reminders via Call, SMS, WhatsApp, or Email. Bulk schedule or auto-trigger with AI-powered follow-ups.",
        IconComponent: ReminderIcon,
        gradient: "from-rose-600 via-pink-500 to-orange-400",
        accentColor: "text-rose-100",
        bgPattern: "bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["Voice Calling", "Bulk Scheduling", "Auto-Trigger"]
    },
    {
        id: 2,
        title: "Customer Self-Service Portal",
        subtitle: "Invoices • Payments • Statements",
        description: "Give customers their own login to view invoices, make payments, and download statements anytime.",
        IconComponent: CustomerPortalIcon,
        gradient: "from-blue-600 via-indigo-500 to-purple-400",
        accentColor: "text-blue-100",
        bgPattern: "bg-[radial-gradient(circle_at_70%_30%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["Online Payments", "Portal URL Sharing", "Activity Tracking"]
    },
    {
        id: 3,
        title: "Vendor Collaboration Portal",
        subtitle: "POs • Expenses • Payments • Statements",
        description: "Vendors log in to view purchase orders, submit bills, track payments, and manage transactions.",
        IconComponent: VendorPortalIcon,
        gradient: "from-emerald-600 via-teal-500 to-cyan-400",
        accentColor: "text-emerald-100",
        bgPattern: "bg-[radial-gradient(circle_at_50%_70%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["Bill Submissions", "Transaction History", "Self-Service"]
    },
    {
        id: 4,
        title: "Team & Employee Management",
        subtitle: "Roles • Permissions • Access Control",
        description: "Create teams, add employees, and assign granular permissions. Full control over who sees what.",
        IconComponent: TeamIcon,
        gradient: "from-violet-600 via-purple-500 to-fuchsia-400",
        accentColor: "text-violet-100",
        bgPattern: "bg-[radial-gradient(circle_at_20%_50%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["Role-Based Access", "Team Creation", "Permission Control"]
    },
    {
        id: 5,
        title: "AI Chatbot Assistant",
        subtitle: "Ask Anything • Get Instant Answers",
        description: "Chat with your data! Ask 'What's my revenue this month?' or 'Show pending invoices' and get instant AI-powered responses.",
        IconComponent: ChatbotIcon,
        gradient: "from-cyan-600 via-teal-500 to-green-400",
        accentColor: "text-cyan-100",
        bgPattern: "bg-[radial-gradient(circle_at_60%_40%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["Natural Language", "Instant Answers", "Smart Queries"]
    },
    {
        id: 6,
        title: "AI Business Intelligence",
        subtitle: "Real-time Analytics & Predictive Forecasting",
        description: "Harness the power of AI to gain actionable insights into your business performance.",
        IconComponent: AnalyticsIcon,
        gradient: "from-sky-600 via-blue-500 to-indigo-400",
        accentColor: "text-sky-100",
        bgPattern: "bg-[radial-gradient(circle_at_80%_50%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["AI Insights", "Cash Flow Forecast", "Smart Reports"]
    },
    {
        id: 7,
        title: "Integrated Inventory & Products",
        subtitle: "Stock Tracking • Auto Updates • Low Stock Alerts",
        description: "Track inventory in real-time with automatic stock updates and AI-powered replenishment suggestions.",
        IconComponent: InventoryIcon,
        gradient: "from-amber-500 via-orange-500 to-red-400",
        accentColor: "text-amber-100",
        bgPattern: "bg-[radial-gradient(circle_at_30%_70%,rgba(255,255,255,0.15),transparent_50%)]",
        features: ["Real-time Tracking", "Low Stock Alerts", "Auto Replenish"]
    },
    {
        id: 8,
        title: "Bank-Grade Security",
        subtitle: "256-bit Encryption • AI Fraud Detection",
        description: "Your financial data protected with enterprise security, encrypted backups, and AI anomaly detection.",
        IconComponent: SecurityIcon,
        gradient: "from-slate-700 via-gray-600 to-zinc-500",
        accentColor: "text-slate-100",
        bgPattern: "bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.1),transparent_50%)]",
        features: ["Encrypted Data", "Secure Backups", "Compliance Ready"]
    }
];

export default function FeatureBannerSlider() {
    const [currentSlide, setCurrentSlide] = useState(0);
    const [isAutoPlaying, setIsAutoPlaying] = useState(true);

    const nextSlide = useCallback(() => {
        setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, []);

    const prevSlide = useCallback(() => {
        setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
    }, []);

    const goToSlide = (index: number) => {
        setCurrentSlide(index);
        setIsAutoPlaying(false);
        // Resume auto-play after 5 seconds of inactivity
        setTimeout(() => setIsAutoPlaying(true), 5000);
    };

    useEffect(() => {
        if (!isAutoPlaying) return;
        const interval = setInterval(nextSlide, 4000);
        return () => clearInterval(interval);
    }, [isAutoPlaying, nextSlide]);

    const slide = slides[currentSlide];
    const IconComponent = slide.IconComponent;

    return (
        <div className="relative w-full overflow-hidden bg-gray-900">
            {/* Main Slider Container */}
            <div className="relative h-[200px] sm:h-[240px] lg:h-[380px]">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={slide.id}
                        initial={{ opacity: 0, x: 100 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -100 }}
                        transition={{ duration: 0.5, ease: "easeInOut" }}
                        className={`absolute inset-0 bg-gradient-to-r ${slide.gradient} ${slide.bgPattern}`}
                    >
                        <div className="max-w-7xl mx-auto px-6 h-full flex items-center">
                            <div className="grid lg:grid-cols-2 gap-8 items-center w-full">
                                {/* Text Content */}
                                <div className="text-white z-10">
                                    <motion.div
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.2 }}
                                        className="flex items-center gap-2 mb-3"
                                    >
                                        <Sparkles className="w-5 h-5 text-yellow-300" />
                                        <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-yellow-300">
                                            AI-Powered Feature
                                        </span>
                                    </motion.div>

                                    <motion.h2
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.3 }}
                                        className="text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-2 tracking-tight"
                                    >
                                        {slide.title}
                                    </motion.h2>

                                    <motion.p
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.4 }}
                                        className={`text-sm sm:text-base font-semibold mb-2 ${slide.accentColor}`}
                                    >
                                        {slide.subtitle}
                                    </motion.p>

                                    <motion.p
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5 }}
                                        className="text-xs sm:text-sm text-white/80 max-w-md leading-relaxed hidden sm:block"
                                    >
                                        {slide.description}
                                    </motion.p>

                                    {/* Feature Tags */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.6 }}
                                        className="flex flex-wrap gap-2 mt-4 hidden sm:flex"
                                    >
                                        {slide.features?.map((feature, idx) => (
                                            <span
                                                key={idx}
                                                className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-semibold text-white border border-white/30"
                                            >
                                                {feature}
                                            </span>
                                        ))}
                                    </motion.div>
                                </div>

                                {/* Enhanced Icon Illustration with Glow */}
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.3, duration: 0.5 }}
                                    className="hidden lg:flex flex-col justify-center items-center gap-6"
                                >
                                    <div className="relative">
                                        {/* Outer glow rings */}
                                        <div className="absolute inset-0 bg-white/5 rounded-full blur-3xl scale-[2] animate-pulse" />
                                        <div className="absolute inset-0 bg-white/10 rounded-full blur-2xl scale-150" />

                                        {/* Main icon container with gradient border */}
                                        <motion.div
                                            animate={{ y: [0, -10, 0] }}
                                            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                                            className="relative"
                                        >
                                            <div className="absolute -inset-1 bg-gradient-to-r from-white/30 via-white/10 to-white/30 rounded-3xl blur-sm" />
                                            <div className="relative bg-gradient-to-br from-white/20 to-white/5 backdrop-blur-md rounded-3xl p-8 border border-white/30 shadow-2xl w-36 h-36 text-white">
                                                <IconComponent />
                                            </div>
                                        </motion.div>
                                    </div>

                                    {/* CTA Button */}
                                    <motion.a
                                        href="/signup"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.7 }}
                                        className="px-6 py-2.5 bg-white text-gray-900 rounded-full font-bold text-sm hover:bg-amber-400 transition-all shadow-lg hover:shadow-xl hover:scale-105"
                                    >
                                        Try Now →
                                    </motion.a>
                                </motion.div>
                            </div>
                        </div>
                    </motion.div>
                </AnimatePresence>

                {/* Navigation Arrows */}
                <button
                    onClick={() => { prevSlide(); setIsAutoPlaying(false); }}
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white p-2 sm:p-3 rounded-full transition-all hover:scale-110 border border-white/20"
                    aria-label="Previous slide"
                >
                    <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                <button
                    onClick={() => { nextSlide(); setIsAutoPlaying(false); }}
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white p-2 sm:p-3 rounded-full transition-all hover:scale-110 border border-white/20"
                    aria-label="Next slide"
                >
                    <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
            </div>

            {/* Slide Indicators */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-2">
                {slides.map((_, index) => (
                    <button
                        key={index}
                        onClick={() => goToSlide(index)}
                        className={`h-2 rounded-full transition-all duration-300 ${index === currentSlide
                            ? 'w-8 bg-white'
                            : 'w-2 bg-white/40 hover:bg-white/60'
                            }`}
                        aria-label={`Go to slide ${index + 1}`}
                    />
                ))}
            </div>
        </div>
    );
}
