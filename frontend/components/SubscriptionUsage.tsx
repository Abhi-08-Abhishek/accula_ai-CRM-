'use client';

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/theme-context';
import {
    fetchUsage,
    selectUsage,
    selectSubscription,
    selectLimits,
    selectFeatures,
    selectIsTrialing
} from '@/store/slices/subscriptionSlice';
import { AppDispatch } from '@/store/store';
import {
    FileText,
    Users,
    Building2,
    UsersRound,
    AlertTriangle,
    ArrowUpRight,
    Sparkles,
    Check,
    X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

interface UsageItemProps {
    icon: React.ReactNode;
    label: string;
    used: number;
    limit: number | null;
    unlimited: boolean;
    isDark: boolean;
}

function UsageItem({ icon, label, used, limit, unlimited, isDark }: UsageItemProps) {
    const percentage = unlimited || !limit ? 0 : Math.round((used / limit) * 100);
    const isWarning = percentage >= 80 && percentage < 100;
    const isExceeded = percentage >= 100;

    return (
        <div className={cn(
            "p-4 rounded-lg border",
            isDark ? "bg-[#2d3136] border-[#3d4148]" : "bg-gray-50 border-gray-200"
        )}>
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center",
                        isExceeded ? "bg-red-500/10" : isWarning ? "bg-amber-500/10" : "bg-[#0078d4]/10"
                    )}>
                        {icon}
                    </div>
                    <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                        {label}
                    </span>
                </div>
                <div className={cn("text-sm font-semibold",
                    isExceeded ? "text-red-500" : isWarning ? "text-amber-500" : isDark ? "text-gray-300" : "text-gray-600"
                )}>
                    {unlimited ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/30">
                            Unlimited
                        </Badge>
                    ) : (
                        `${used} / ${limit}`
                    )}
                </div>
            </div>

            {!unlimited && limit && (
                <div className="space-y-1">
                    <Progress
                        value={Math.min(percentage, 100)}
                        className="h-2"
                        indicatorClassName={cn(
                            isExceeded ? "bg-red-500" : isWarning ? "bg-amber-500" : "bg-[#0078d4]"
                        )}
                    />
                    {isWarning && !isExceeded && (
                        <div className="flex items-center gap-1 text-xs text-amber-500">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Approaching limit ({percentage}% used)</span>
                        </div>
                    )}
                    {isExceeded && (
                        <div className="flex items-center gap-1 text-xs text-red-500">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Limit reached! Upgrade to continue.</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

interface FeatureItemProps {
    name: string;
    enabled: boolean;
    isDark: boolean;
}

function FeatureItem({ name, enabled, isDark }: FeatureItemProps) {
    return (
        <div className={cn(
            "flex items-center gap-2 py-2 px-3 rounded-lg",
            isDark ? "bg-[#2d3136]" : "bg-gray-50"
        )}>
            {enabled ? (
                <Check className="w-4 h-4 text-emerald-500" />
            ) : (
                <X className="w-4 h-4 text-gray-400" />
            )}
            <span className={cn(
                "text-sm",
                enabled
                    ? isDark ? "text-white" : "text-gray-900"
                    : "text-gray-400"
            )}>
                {name}
            </span>
        </div>
    );
}

export function SubscriptionUsage() {
    const dispatch = useDispatch<AppDispatch>();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const subscription = useSelector(selectSubscription);
    const usage = useSelector(selectUsage);
    const limits = useSelector(selectLimits);
    const features = useSelector(selectFeatures);
    const isTrialing = useSelector(selectIsTrialing);

    useEffect(() => {
        dispatch(fetchUsage());
    }, [dispatch]);

    if (!usage) {
        return null;
    }

    // Determine feature states
    const hasTeams = features?.services?.['team-service'] !== false;
    const hasChatbot = features?.chatbot !== false && features?.services?.['chatbot-service'] !== false;
    const hasReminders = features?.services?.['reminder-service'] !== false;
    const hasReports = features?.reports !== false && features?.services?.['report-service'] !== false;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
                "rounded-xl border overflow-hidden",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
            )}
        >
            {/* Header */}
            <div className={cn(
                "px-6 py-4 border-b flex items-center justify-between",
                isDark ? "border-[#2d3136]" : "border-gray-100"
            )}>
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                        <Sparkles className="w-5 h-5 text-violet-500" />
                    </div>
                    <div>
                        <h2 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Plan Usage
                        </h2>
                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                            {subscription?.planName || 'Current plan'} • {subscription?.status}
                        </p>
                    </div>
                </div>
                {isTrialing && (
                    <Link href="/subscription/plans">
                        <Button size="sm" className="bg-[#0078d4] hover:bg-[#106ebe]">
                            <ArrowUpRight className="w-4 h-4 mr-1" />
                            Upgrade
                        </Button>
                    </Link>
                )}
            </div>

            {/* Usage Grid */}
            <div className="p-6">
                <div className="grid md:grid-cols-2 gap-4 mb-6">
                    <UsageItem
                        icon={<FileText className={cn("w-4 h-4", usage.invoices.unlimited ? "text-emerald-500" : "text-[#0078d4]")} />}
                        label="Invoices"
                        used={usage.invoices.used}
                        limit={usage.invoices.limit}
                        unlimited={usage.invoices.unlimited}
                        isDark={isDark}
                    />
                    <UsageItem
                        icon={<UsersRound className={cn("w-4 h-4", usage.teams.unlimited ? "text-emerald-500" : "text-[#0078d4]")} />}
                        label="Teams"
                        used={usage.teams.used}
                        limit={usage.teams.limit}
                        unlimited={usage.teams.unlimited}
                        isDark={isDark}
                    />
                    <UsageItem
                        icon={<Building2 className={cn("w-4 h-4", usage.companies.unlimited ? "text-emerald-500" : "text-[#0078d4]")} />}
                        label="Companies"
                        used={usage.companies.used}
                        limit={usage.companies.limit}
                        unlimited={usage.companies.unlimited}
                        isDark={isDark}
                    />
                    <UsageItem
                        icon={<Users className={cn("w-4 h-4", usage.users.unlimited ? "text-emerald-500" : "text-[#0078d4]")} />}
                        label="Users"
                        used={usage.users.used}
                        limit={usage.users.limit}
                        unlimited={usage.users.unlimited}
                        isDark={isDark}
                    />
                </div>

                {/* Features */}
                <div>
                    <h3 className={cn("text-sm font-medium mb-3", isDark ? "text-gray-400" : "text-gray-500")}>
                        Included Features
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <FeatureItem name="Teams" enabled={hasTeams} isDark={isDark} />
                        <FeatureItem name="AI Chatbot" enabled={hasChatbot} isDark={isDark} />
                        <FeatureItem name="Reminders" enabled={hasReminders} isDark={isDark} />
                        <FeatureItem name="Reports" enabled={hasReports} isDark={isDark} />
                    </div>
                </div>

                {/* Upgrade prompt for trial users */}
                {isTrialing && (
                    <div className={cn(
                        "mt-6 p-4 rounded-lg flex items-center justify-between",
                        isDark ? "bg-blue-500/10 border border-blue-500/20" : "bg-blue-50 border border-blue-100"
                    )}>
                        <div className="flex items-center gap-3">
                            <Sparkles className="w-5 h-5 text-blue-500 flex-shrink-0" />
                            <div>
                                <p className={cn("font-medium", isDark ? "text-blue-300" : "text-blue-700")}>
                                    Upgrade for more
                                </p>
                                <p className={cn("text-sm", isDark ? "text-blue-400" : "text-blue-600")}>
                                    Get unlimited invoices, teams, and premium features
                                </p>
                            </div>
                        </div>
                        <Link href="/subscription/checkout?plan=standard">
                            <Button size="sm" variant="outline" className="border-blue-500 text-blue-500 hover:bg-blue-500/10">
                                View Plans
                            </Button>
                        </Link>
                    </div>
                )}
            </div>
        </motion.div>
    );
}

export default SubscriptionUsage;
