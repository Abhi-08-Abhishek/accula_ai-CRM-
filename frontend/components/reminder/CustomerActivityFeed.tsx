"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/contexts/theme-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import api from "@/lib/api";
import {
    Activity, Clock, CheckCircle2, AlertTriangle, BellOff,
    RefreshCw, ChevronRight, MessageSquare
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface ActivityItem {
    id: string;
    type: 'promise' | 'snooze' | 'dispute';
    title: string;
    description: string;
    timestamp: string;
    invoiceId: string;
    severity: 'normal' | 'high';
}

export function CustomerActivityFeed() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [activities, setActivities] = useState<ActivityItem[]>([]);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState(false);

    const fetchActivity = async () => {
        try {
            setError(false);
            setLoading(true);
            const res = await api.get("/v1/reminders/analytics/activity-feed");
            if (res.data.success) {
                setActivities(res.data.data);
            }
        } catch (err) {
            console.error("Failed to fetch activity feed", err);
            setError(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchActivity();
        // Poll every 30 seconds for live updates
        const interval = setInterval(fetchActivity, 30000);
        return () => clearInterval(interval);
    }, []);

    const getActivityIcon = (type: string) => {
        switch (type) {
            case 'promise': return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
            case 'snooze': return <BellOff className="h-4 w-4 text-blue-500" />;
            case 'dispute': return <AlertTriangle className="h-4 w-4 text-red-500" />;
            default: return <Activity className="h-4 w-4 text-gray-500" />;
        }
    };

    return (
        <Card className={cn("h-full", isDark ? "bg-[#232629] border-[#2d3136]" : "")}>
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className={cn("text-base flex items-center gap-2", isDark ? "text-white" : "")}>
                            <Activity className="h-4 w-4 text-indigo-500" />
                            Live Customer Activity
                        </CardTitle>
                        <CardDescription>Real-time updates from customer portal</CardDescription>
                    </div>
                    <Button variant="ghost" size="icon" onClick={fetchActivity} disabled={loading}>
                        <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-[300px] pr-4">
                    {error ? (
                        <div className="flex flex-col items-center justify-center h-40 text-red-500">
                            <AlertTriangle className="h-8 w-8 mb-2 opacity-50" />
                            <p className="text-sm font-medium">Failed to load activity</p>
                            <Button variant="link" size="sm" onClick={fetchActivity} className="text-red-500 underline mt-1">
                                Retry
                            </Button>
                        </div>
                    ) : activities.length === 0 && !loading ? (
                        <div className="flex flex-col items-center justify-center h-40 text-gray-500">
                            <Clock className="h-8 w-8 mb-2 opacity-20" />
                            <p className="text-sm">No recent activity</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {activities.map((item) => (
                                <div key={item.id} className="relative pl-6 pb-1 last:pb-0 group">
                                    {/* Timeline Line */}
                                    <div className="absolute left-[9px] top-6 bottom-[-10px] w-px bg-gray-200 dark:bg-gray-800 last:hidden" />

                                    {/* Icon Bubble */}
                                    <div className={cn(
                                        "absolute left-0 top-1 h-5 w-5 rounded-full border-2 flex items-center justify-center z-10",
                                        isDark ? "bg-[#1a1d20] border-gray-700" : "bg-white border-gray-100"
                                    )}>
                                        {getActivityIcon(item.type)}
                                    </div>

                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <p className={cn("text-sm font-medium", isDark ? "text-gray-200" : "text-gray-900")}>
                                                {item.title}
                                            </p>
                                            <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                                                {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                                            {item.description}
                                        </p>
                                        {item.type === 'dispute' && (
                                            <Badge variant="destructive" className="mt-1 text-[10px] h-5">Action Required</Badge>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
