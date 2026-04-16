'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { auditLogApi } from '@/lib/api-client';
import {
    Shield, ArrowRight, Plus, Edit, Trash2, Eye, LogIn, LogOut,
    CheckCircle, AlertTriangle, FileText, RefreshCw, FileDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { formatDistanceToNow, parseISO, isToday } from 'date-fns';

interface ActivityLogWidgetProps {
    isDark?: boolean;
}

const actionIcons: Record<string, any> = {
    create: Plus,
    update: Edit,
    delete: Trash2,
    view: Eye,
    login: LogIn,
    logout: LogOut,
    approve: CheckCircle,
    reject: AlertTriangle,
    default: FileText
};

const actionColors: Record<string, { bg: string; text: string }> = {
    create: { bg: 'bg-emerald-500/20', text: 'text-emerald-500' },
    update: { bg: 'bg-blue-500/20', text: 'text-blue-500' },
    delete: { bg: 'bg-red-500/20', text: 'text-red-500' },
    view: { bg: 'bg-gray-500/20', text: 'text-gray-500' },
    login: { bg: 'bg-violet-500/20', text: 'text-violet-500' },
    logout: { bg: 'bg-orange-500/20', text: 'text-orange-500' },
    default: { bg: 'bg-gray-500/20', text: 'text-gray-500' }
};

export function ActivityLogWidget({ isDark }: ActivityLogWidgetProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [activities, setActivities] = useState<any[]>([]);
    const [todayCount, setTodayCount] = useState(0);

    useEffect(() => {
        fetchActivities();
    }, []);

    const fetchActivities = async () => {
        try {
            setLoading(true);
            const res = await auditLogApi.getAll({ limit: 5 });
            const logs = res.data.data || [];
            setActivities(logs.slice(0, 4));

            const todayLogs = logs.filter((log: any) => {
                try {
                    return isToday(parseISO(log.createdAt));
                } catch {
                    return false;
                }
            });
            setTodayCount(todayLogs.length);
        } catch (err) {
            console.error('Failed to fetch activity logs:', err);
        } finally {
            setLoading(false);
        }
    };

    const formatTime = (dateStr: string) => {
        try {
            return formatDistanceToNow(parseISO(dateStr), { addSuffix: true });
        } catch {
            return '-';
        }
    };

    const handleExport = () => {
        const headers = ["Date", "Action", "Resource", "User"];
        const rows = activities.map(a => [
            a.createdAt,
            a.action,
            a.resource,
            a.userId
        ]);

        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `activity_log_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className={cn(
                "p-5 rounded-xl border flex flex-col",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
            )}
        >
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className={cn("p-2 rounded-lg", isDark ? "bg-violet-900/30" : "bg-violet-100")}>
                        <Shield className="w-4 h-4 text-violet-500" />
                    </div>
                    <div>
                        <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Activity Log
                        </h3>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExport}
                        className={cn("h-7 text-[11px] gap-1.5", isDark ? "border-[#2d3136] hover:bg-[#2d3136] text-gray-400" : "border-gray-200 text-gray-600")}
                    >
                        <FileDown className="w-3.5 h-3.5" />
                        Export
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push('/activity-log')}
                        className={cn("text-xs h-7", isDark ? "text-violet-400 hover:bg-[#2d3136]" : "text-violet-600")}
                    >
                        View All <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                </div>
            </div>

            <div className={cn("px-3 py-2 rounded-lg mb-3 flex items-center justify-between", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
                <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Today's Activity</span>
                <Badge className={cn("font-bold", isDark ? "bg-violet-900/50 text-violet-400" : "bg-violet-100 text-violet-600")}>
                    {loading ? '-' : todayCount} actions
                </Badge>
            </div>

            <div className="flex-1 space-y-2">
                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <RefreshCw className="w-5 h-5 animate-spin text-gray-400" />
                    </div>
                ) : activities.length === 0 ? (
                    <div className={cn("text-center py-6", isDark ? "text-gray-500" : "text-gray-400")}>
                        <Shield className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-xs">No recent activities</p>
                    </div>
                ) : (
                    activities.map((activity, idx) => {
                        const config = actionColors[activity.action] || actionColors.default;
                        const Icon = actionIcons[activity.action] || actionIcons.default;

                        return (
                            <div
                                key={activity.id || idx}
                                className={cn(
                                    "flex items-center gap-3 p-2 rounded-lg transition-colors cursor-pointer",
                                    isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50"
                                )}
                                onClick={() => router.push('/activity-log')}
                            >
                                <div className={cn("p-1.5 rounded-md", config.bg)}>
                                    <Icon className={cn("w-3 h-3", config.text)} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className={cn("text-xs font-medium capitalize", isDark ? "text-gray-300" : "text-gray-700")}>
                                            {activity.action}
                                        </span>
                                        <span className={cn("text-xs", isDark ? "text-gray-600" : "text-gray-400")}>on</span>
                                        <span className={cn("text-xs font-medium truncate", isDark ? "text-blue-400" : "text-blue-600")}>
                                            {activity.resource}
                                        </span>
                                    </div>
                                    <p className={cn("text-[10px] mt-0.5", isDark ? "text-gray-500" : "text-gray-400")}>
                                        {formatTime(activity.createdAt)}
                                    </p>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </motion.div>
    );
}
