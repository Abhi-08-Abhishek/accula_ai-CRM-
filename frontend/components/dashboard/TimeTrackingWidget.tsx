'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { timeTrackingApi } from '@/lib/api-client';
import { Clock, Play, Square, Timer, ArrowRight, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface TimeTrackingWidgetProps {
    isDark?: boolean;
}

export function TimeTrackingWidget({ isDark }: TimeTrackingWidgetProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [runningTimer, setRunningTimer] = useState<any>(null);
    const [elapsedTime, setElapsedTime] = useState(0);
    const [totals, setTotals] = useState({ todayHours: 0, weekHours: 0, entries: 0 });
    const timerRef = useRef<any>(null);

    useEffect(() => {
        fetchData();
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, []);

    useEffect(() => {
        if (runningTimer) {
            timerRef.current = setInterval(() => {
                const startTime = new Date(runningTimer.timerStarted).getTime();
                setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
            }, 1000);
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [runningTimer]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [timerRes, entriesRes] = await Promise.all([
                timeTrackingApi.getRunningTimer(),
                timeTrackingApi.getAll({ page: 1 })
            ]);

            if (timerRes.data.hasRunningTimer) {
                setRunningTimer(timerRes.data.data);
            }

            // Calculate today's and this week's hours
            const entries = entriesRes.data.data || [];
            const today = new Date().toDateString();
            const weekStart = new Date();
            weekStart.setDate(weekStart.getDate() - weekStart.getDay());

            let todayMinutes = 0;
            let weekMinutes = 0;

            entries.forEach((entry: any) => {
                const entryDate = new Date(entry.date);
                if (entryDate.toDateString() === today) {
                    todayMinutes += entry.duration || 0;
                }
                if (entryDate >= weekStart) {
                    weekMinutes += entry.duration || 0;
                }
            });

            setTotals({
                todayHours: Math.round(todayMinutes / 60 * 10) / 10,
                weekHours: Math.round(weekMinutes / 60 * 10) / 10,
                entries: entries.length
            });
        } catch (err) {
            console.error('Failed to fetch time tracking data:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleStartTimer = async () => {
        try {
            const res = await timeTrackingApi.startTimer({ taskName: 'Quick Task' });
            setRunningTimer(res.data.data);
        } catch (err) {
            console.error('Failed to start timer:', err);
        }
    };

    const handleStopTimer = async () => {
        if (!runningTimer) return;
        try {
            await timeTrackingApi.stopTimer(runningTimer.id);
            setRunningTimer(null);
            setElapsedTime(0);
            fetchData();
        } catch (err) {
            console.error('Failed to stop timer:', err);
        }
    };

    const formatElapsedTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className={cn(
                "p-5 rounded-xl border flex flex-col",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
            )}
        >
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className={cn("p-2 rounded-lg", isDark ? "bg-blue-900/30" : "bg-blue-100")}>
                        <Timer className="w-4 h-4 text-blue-500" />
                    </div>
                    <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                        Time Tracking
                    </h3>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push('/time-tracking')}
                    className={cn("text-xs h-7", isDark ? "text-blue-400 hover:bg-[#2d3136]" : "text-blue-600")}
                >
                    View All <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
            </div>

            {/* Running Timer */}
            {runningTimer && (
                <div className={cn(
                    "p-3 rounded-lg mb-3 flex items-center justify-between",
                    "bg-gradient-to-r from-blue-600 to-blue-700 text-white"
                )}>
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                        <span className="text-sm font-medium truncate max-w-[100px]">
                            {runningTimer.taskName || 'Timer'}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold">{formatElapsedTime(elapsedTime)}</span>
                        <button
                            onClick={handleStopTimer}
                            className="p-1.5 bg-white/20 rounded-md hover:bg-white/30 transition-colors"
                        >
                            <Square className="w-3 h-3" />
                        </button>
                    </div>
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 mb-4">
                <div className={cn("p-3 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
                    <p className={cn("text-xs mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Today</p>
                    <p className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>
                        {loading ? '-' : `${totals.todayHours}h`}
                    </p>
                </div>
                <div className={cn("p-3 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
                    <p className={cn("text-xs mb-1", isDark ? "text-gray-500" : "text-gray-400")}>This Week</p>
                    <p className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>
                        {loading ? '-' : `${totals.weekHours}h`}
                    </p>
                </div>
            </div>

            {/* Quick Start Button */}
            {!runningTimer && (
                <Button
                    size="sm"
                    onClick={handleStartTimer}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                >
                    <Play className="w-3 h-3 mr-1.5" /> Start Timer
                </Button>
            )}
        </motion.div>
    );
}
