'use client';

import { useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ChevronLeft, ChevronRight, BarChart3, FileText, Users, Bot, Receipt, Bell } from 'lucide-react';

// Mock screen data for the showcase - Light Theme
const screens = [
    {
        id: 'dashboard',
        title: 'Dashboard',
        subtitle: 'Real-time insights at a glance',
        icon: BarChart3,
        gradient: 'from-blue-600 to-cyan-500',
        mockContent: (
            <div className="p-6 space-y-4">
                {/* Header Stats */}
                <div className="grid grid-cols-4 gap-3">
                    {[
                        { label: 'Revenue', value: '₹12.4L', change: '+23%', color: 'emerald' },
                        { label: 'Expenses', value: '₹4.2L', change: '-8%', color: 'red' },
                        { label: 'Pending', value: '₹2.1L', change: '12 invoices', color: 'amber' },
                        { label: 'Profit', value: '₹8.2L', change: '+31%', color: 'blue' },
                    ].map((stat, i) => (
                        <div key={i} className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
                            <p className="text-[10px] text-gray-500 mb-1">{stat.label}</p>
                            <p className="text-lg font-bold text-gray-900">{stat.value}</p>
                            <p className={`text-[10px] text-${stat.color}-600`}>{stat.change}</p>
                        </div>
                    ))}
                </div>
                {/* Charts */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                        <p className="text-xs text-gray-600 mb-3">Revenue Trend</p>
                        <div className="flex items-end gap-1 h-20">
                            {[40, 55, 45, 65, 50, 75, 85].map((h, i) => (
                                <div
                                    key={i}
                                    className="flex-1 bg-gradient-to-t from-blue-600 to-blue-400 rounded-t"
                                    style={{ height: `${h}%` }}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                        <p className="text-xs text-gray-600 mb-3">Expenses by Category</p>
                        <div className="flex items-center justify-center h-20">
                            <svg className="w-16 h-16" viewBox="0 0 36 36">
                                <circle cx="18" cy="18" r="14" fill="none" stroke="#e5e7eb" strokeWidth="4" />
                                <circle cx="18" cy="18" r="14" fill="none" stroke="#818cf8" strokeWidth="4"
                                    strokeDasharray="40 60" strokeDashoffset="0" className="-rotate-90 origin-center" />
                                <circle cx="18" cy="18" r="14" fill="none" stroke="#f472b6" strokeWidth="4"
                                    strokeDasharray="30 70" strokeDashoffset="-40" className="-rotate-90 origin-center" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>
        ),
    },
    {
        id: 'invoices',
        title: 'Invoices',
        subtitle: 'GST-compliant invoicing',
        icon: FileText,
        gradient: 'from-purple-600 to-pink-500',
        mockContent: (
            <div className="p-6 space-y-3">
                <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-medium text-gray-900">Recent Invoices</p>
                    <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded">+ New Invoice</span>
                </div>
                {[
                    { id: 'INV-2024-156', client: 'ABC Technologies', amount: '₹45,000', status: 'Paid', color: 'emerald' },
                    { id: 'INV-2024-155', client: 'XYZ Solutions', amount: '₹32,500', status: 'Pending', color: 'amber' },
                    { id: 'INV-2024-154', client: 'Sample Corp', amount: '₹18,750', status: 'Overdue', color: 'red' },
                    { id: 'INV-2024-153', client: 'Tech Innovators', amount: '₹67,200', status: 'Paid', color: 'emerald' },
                ].map((inv, i) => (
                    <div key={i} className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-gray-900">{inv.id}</p>
                            <p className="text-xs text-gray-500">{inv.client}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-sm font-semibold text-gray-900">{inv.amount}</p>
                            <span className={`text-[10px] bg-${inv.color}-100 text-${inv.color}-600 px-2 py-0.5 rounded`}>
                                {inv.status}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        ),
    },
    {
        id: 'gst',
        title: 'GST Reports',
        subtitle: 'Automated compliance',
        icon: Receipt,
        gradient: 'from-orange-600 to-red-500',
        mockContent: (
            <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                    {[
                        { name: 'GSTR-1', desc: 'Sales Returns', status: 'Filed', date: 'Nov 2024' },
                        { name: 'GSTR-3B', desc: 'Summary Return', status: 'Pending', date: 'Dec 2024' },
                    ].map((report, i) => (
                        <div key={i} className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                            <p className="text-lg font-bold text-gray-900 mb-1">{report.name}</p>
                            <p className="text-xs text-gray-500 mb-2">{report.desc}</p>
                            <div className="flex items-center justify-between">
                                <span className="text-xs text-gray-400">{report.date}</span>
                                <span className={`text-xs px-2 py-0.5 rounded ${report.status === 'Filed' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                    {report.status}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                    <p className="text-sm font-medium text-gray-900 mb-3">Tax Summary</p>
                    <div className="space-y-2">
                        {[
                            { label: 'Output GST', value: '₹2,45,000' },
                            { label: 'Input GST', value: '₹1,82,000' },
                            { label: 'Net Payable', value: '₹63,000' },
                        ].map((item, i) => (
                            <div key={i} className="flex justify-between text-sm">
                                <span className="text-gray-500">{item.label}</span>
                                <span className="text-gray-900 font-medium">{item.value}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        ),
    },
    {
        id: 'team',
        title: 'Team Management',
        subtitle: 'Role-based access control',
        icon: Users,
        gradient: 'from-green-600 to-emerald-500',
        mockContent: (
            <div className="p-6 space-y-4">
                <p className="text-sm font-medium text-gray-900 mb-3">Team Members</p>
                {[
                    { name: 'Rahul Sharma', role: 'Admin', avatar: 'RS', color: 'blue' },
                    { name: 'Priya Patel', role: 'Accountant', avatar: 'PP', color: 'purple' },
                    { name: 'Amit Kumar', role: 'Viewer', avatar: 'AK', color: 'green' },
                ].map((member, i) => (
                    <div key={i} className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full bg-${member.color}-100 flex items-center justify-center text-${member.color}-600 text-sm font-medium`}>
                            {member.avatar}
                        </div>
                        <div className="flex-1">
                            <p className="text-sm font-medium text-gray-900">{member.name}</p>
                            <p className="text-xs text-gray-500">{member.role}</p>
                        </div>
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">Edit</span>
                    </div>
                ))}
            </div>
        ),
    },
    {
        id: 'ai',
        title: 'AI Assistant',
        subtitle: 'Ask anything about your finances',
        icon: Bot,
        gradient: 'from-indigo-600 to-violet-500',
        mockContent: (
            <div className="p-6 space-y-4">
                <div className="space-y-3">
                    <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                            <Bot className="w-4 h-4 text-indigo-600" />
                        </div>
                        <div className="bg-gray-100 rounded-lg p-3 border border-gray-200 flex-1">
                            <p className="text-sm text-gray-700">How can I help you today?</p>
                        </div>
                    </div>
                    <div className="flex gap-3 justify-end">
                        <div className="bg-blue-100 rounded-lg p-3 border border-blue-200 max-w-[80%]">
                            <p className="text-sm text-blue-700">What's my revenue this month?</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                            <Bot className="w-4 h-4 text-indigo-600" />
                        </div>
                        <div className="bg-gray-100 rounded-lg p-3 border border-gray-200 flex-1">
                            <p className="text-sm text-gray-700">Your total revenue this month is <span className="text-emerald-600 font-semibold">₹4,85,000</span>, which is 23% higher than last month.</p>
                        </div>
                    </div>
                </div>
            </div>
        ),
    },
    {
        id: 'reminders',
        title: 'Smart Reminders',
        subtitle: 'Never miss a deadline',
        icon: Bell,
        gradient: 'from-pink-600 to-rose-500',
        mockContent: (
            <div className="p-6 space-y-4">
                <p className="text-sm font-medium text-gray-900 mb-3">Upcoming Reminders</p>
                {[
                    { title: 'GST Payment Due', desc: 'December 20, 2024', type: 'Tax', color: 'red' },
                    { title: 'Invoice Follow-up', desc: 'ABC Technologies - ₹45,000', type: 'Invoice', color: 'amber' },
                    { title: 'Subscription Renewal', desc: 'Pro Plan - Jan 1, 2025', type: 'Billing', color: 'blue' },
                ].map((reminder, i) => (
                    <div key={i} className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm flex items-start gap-3">
                        <div className={`w-2 h-2 rounded-full bg-${reminder.color}-500 mt-2`} />
                        <div className="flex-1">
                            <p className="text-sm font-medium text-gray-900">{reminder.title}</p>
                            <p className="text-xs text-gray-500">{reminder.desc}</p>
                        </div>
                        <span className={`text-[10px] bg-${reminder.color}-100 text-${reminder.color}-600 px-2 py-0.5 rounded`}>
                            {reminder.type}
                        </span>
                    </div>
                ))}
            </div>
        ),
    },
];

export default function DashboardShowcase() {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(true);
    const [activeIndex, setActiveIndex] = useState(0);

    const checkScroll = () => {
        if (scrollRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
            setCanScrollLeft(scrollLeft > 0);
            setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);

            // Calculate active index
            const cardWidth = 400 + 24; // card width + gap
            const newIndex = Math.round(scrollLeft / cardWidth);
            setActiveIndex(Math.min(newIndex, screens.length - 1));
        }
    };

    useEffect(() => {
        checkScroll();
        const scrollElement = scrollRef.current;
        if (scrollElement) {
            scrollElement.addEventListener('scroll', checkScroll);
            return () => scrollElement.removeEventListener('scroll', checkScroll);
        }
    }, []);

    const scroll = (direction: 'left' | 'right') => {
        if (scrollRef.current) {
            const scrollAmount = 424; // card width + gap
            scrollRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth',
            });
        }
    };

    return (
        <section className="py-24 px-4 overflow-hidden bg-gray-50">
            <div className="max-w-7xl mx-auto">
                {/* Section Header */}
                <div className="text-center mb-12">
                    <motion.span
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="inline-block px-4 py-2 bg-[#0078d4]/10 border border-[#0078d4]/20 text-[#0078d4] rounded-full text-sm mb-4"
                    >
                        ✨ Interactive Product Tour
                    </motion.span>
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className="text-4xl md:text-5xl font-bold text-gray-900 mb-4"
                    >
                        See Accula
                        <span className="text-[#0078d4]"> in Action</span>
                    </motion.h2>
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.2 }}
                        className="text-gray-600 text-lg max-w-2xl mx-auto"
                    >
                        Scroll through our powerful features and see how Accula transforms your financial management
                    </motion.p>
                </div>

                {/* Scrollable Container */}
                <div className="relative">
                    {/* Navigation Buttons */}
                    {canScrollLeft && (
                        <button
                            onClick={() => scroll('left')}
                            className="absolute left-0 top-1/2 -translate-y-1/2 z-20 w-12 h-12 bg-white hover:bg-gray-50 border border-gray-200 rounded-full flex items-center justify-center text-gray-700 shadow-lg transition-all hover:scale-110"
                        >
                            <ChevronLeft className="w-6 h-6" />
                        </button>
                    )}
                    {canScrollRight && (
                        <button
                            onClick={() => scroll('right')}
                            className="absolute right-0 top-1/2 -translate-y-1/2 z-20 w-12 h-12 bg-white hover:bg-gray-50 border border-gray-200 rounded-full flex items-center justify-center text-gray-700 shadow-lg transition-all hover:scale-110"
                        >
                            <ChevronRight className="w-6 h-6" />
                        </button>
                    )}

                    {/* Gradient Overlays */}
                    <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-gray-50 to-transparent z-10 pointer-events-none" />
                    <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-gray-50 to-transparent z-10 pointer-events-none" />

                    {/* Cards Container */}
                    <div
                        ref={scrollRef}
                        className="flex gap-6 overflow-x-auto scrollbar-hide px-8 py-4 snap-x snap-mandatory"
                        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                    >
                        {screens.map((screen, index) => (
                            <motion.div
                                key={screen.id}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: index * 0.1 }}
                                className="flex-shrink-0 snap-center"
                            >
                                <div className="w-[400px] rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xl hover:shadow-2xl hover:border-[#0078d4]/30 transition-all duration-300 group">
                                    {/* Card Header */}
                                    <div className={`bg-gradient-to-r ${screen.gradient} p-4`}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                                                <screen.icon className="w-5 h-5 text-white" />
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-semibold text-white">{screen.title}</h3>
                                                <p className="text-sm text-white/70">{screen.subtitle}</p>
                                            </div>
                                        </div>
                                        {/* Browser dots */}
                                        <div className="flex gap-1.5 mt-4">
                                            <div className="w-2.5 h-2.5 rounded-full bg-white/30" />
                                            <div className="w-2.5 h-2.5 rounded-full bg-white/30" />
                                            <div className="w-2.5 h-2.5 rounded-full bg-white/30" />
                                        </div>
                                    </div>
                                    {/* Card Content - Mock Screen */}
                                    <div className="h-[320px] bg-gray-50 overflow-hidden">
                                        {screen.mockContent}
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>

                {/* Progress Dots */}
                <div className="flex justify-center gap-2 mt-8">
                    {screens.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => {
                                if (scrollRef.current) {
                                    scrollRef.current.scrollTo({
                                        left: index * 424,
                                        behavior: 'smooth',
                                    });
                                }
                            }}
                            className={`w-2 h-2 rounded-full transition-all ${index === activeIndex
                                ? 'w-8 bg-[#0078d4]'
                                : 'bg-gray-300 hover:bg-gray-400'
                                }`}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}
