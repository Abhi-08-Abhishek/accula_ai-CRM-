'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
    Loader2,
    Smartphone,
    CheckCircle2,
    XCircle,
    RefreshCw,
    LogOut,
    MessageSquare,
    AlertCircle,
    Copy,
    ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { whatsappApi } from '@/lib/api-client';
import { useTheme } from '@/contexts/theme-context';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export function WhatsAppSettings() {
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const [status, setStatus] = useState<'connected' | 'disconnected' | 'qr_ready' | 'loading' | 'connecting'>('loading');
    const [qr, setQr] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [polling, setPolling] = useState(false);

    const fetchStatus = useCallback(async () => {
        try {
            const response = await whatsappApi.getStatus();
            if (response.data.success) {
                setStatus(response.data.status);
                if (response.data.status === 'qr_ready') {
                    const qrResponse = await whatsappApi.getQR();
                    setQr(qrResponse.data.qr);
                } else {
                    setQr(null);
                }
            }
        } catch (error) {
            console.error('Failed to fetch WhatsApp status:', error);
        }
    }, []);

    const handleInit = async () => {
        setLoading(true);
        try {
            await whatsappApi.init();
            toast({ title: 'Initializing', description: 'Requesting QR code...' });
            await fetchStatus();
            setPolling(true);
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to initialize WhatsApp', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        if (!confirm('Are you sure you want to disconnect WhatsApp?')) return;
        setLoading(true);
        try {
            await whatsappApi.logout();
            toast({ title: 'Disconnected', description: 'WhatsApp session ended' });
            setStatus('disconnected');
            setQr(null);
            setPolling(false);
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to logout', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    // Polling for status updates when in setup or transitioning stages
    useEffect(() => {
        let timer: any;
        const shouldPoll = polling || ['qr_ready', 'connecting'].includes(status);

        if (shouldPoll && status !== 'connected') {
            timer = setInterval(() => {
                fetchStatus();
            }, 3000);
        } else if (status === 'connected') {
            setPolling(false);
            // Only toast if we were previously in a non-connected state to avoid duplicate toasts
        }

        return () => clearInterval(timer);
    }, [polling, status, fetchStatus]);

    // Initial fetch
    useEffect(() => {
        fetchStatus().finally(() => setLoading(false));
    }, [fetchStatus]);

    return (
        <Card className={cn(
            "w-full overflow-hidden border",
            isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white shadow-sm"
        )}>
            <CardHeader className="border-b border-gray-100 dark:border-[#2d3136] pb-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center",
                            isDark ? "bg-emerald-500/20" : "bg-emerald-500/10"
                        )}>
                            <MessageSquare className="w-5 h-5 text-emerald-500" />
                        </div>
                        <div>
                            <CardTitle className={cn("text-lg", isDark ? "text-white" : "text-gray-900")}>
                                WhatsApp Own-Number
                            </CardTitle>
                            <CardDescription className={isDark ? "text-gray-400" : ""}>
                                Link your personal or business number to automate communications
                            </CardDescription>
                        </div>
                    </div>
                    {status === 'connected' ? (
                        <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white gap-1.5 px-3 py-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                        </Badge>
                    ) : (
                        <Badge variant="outline" className={cn(
                            "gap-1.5 px-3 py-1",
                            (status === 'loading' || status === 'connecting') ? "animate-pulse" : "",
                            isDark ? "border-[#3d4148] text-gray-400" : "border-gray-200 text-gray-500"
                        )}>
                            <Smartphone className="w-3.5 h-3.5" /> {status === 'connecting' ? 'Connecting...' : 'Disconnected'}
                        </Badge>
                    )}
                </div>
            </CardHeader>

            <CardContent className="pt-6">
                <AnimatePresence mode="wait">
                    {status === 'loading' ? (
                        <motion.div
                            key="loading"
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="flex flex-col items-center justify-center py-12"
                        >
                            <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-2" />
                            <p className="text-sm text-gray-500">Retrieving connection status...</p>
                        </motion.div>
                    ) : status === 'connected' ? (
                        <motion.div
                            key="connected"
                            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className="space-y-6 py-4"
                        >
                            <div className={cn(
                                "flex items-start gap-4 p-4 rounded-xl",
                                isDark ? "bg-emerald-500/10 border border-emerald-500/20" : "bg-emerald-50/50 border border-emerald-100"
                            )}>
                                <div className="bg-emerald-500 rounded-full p-2 mt-0.5">
                                    <CheckCircle2 className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h4 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>WhatsApp is Active</h4>
                                    <p className={cn("text-sm mt-1", isDark ? "text-gray-400" : "text-gray-500")}>
                                        All reminders, receipts, and chatbot interactions are now going through your linked number.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FeatureItem
                                    icon={<Smartphone className="w-4 h-4 text-blue-500" />}
                                    title="Own Number"
                                    desc="Customers see your verified logo and number."
                                    isDark={isDark}
                                />
                                <FeatureItem
                                    icon={<RefreshCw className="w-4 h-4 text-purple-500" />}
                                    title="Auto-Reconnect"
                                    desc="Always stays online even if the app is closed."
                                    isDark={isDark}
                                />
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="setup"
                            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className="flex flex-col md:flex-row items-center gap-8 py-4"
                        >
                            {/* QR Code Section */}
                            <div className={cn(
                                "relative p-6 rounded-2xl border-2 border-dashed flex items-center justify-center min-w-[240px] min-h-[240px]",
                                isDark ? "border-[#3d4148] bg-black/20" : "border-gray-200 bg-gray-50/50"
                            )}>
                                {status === 'connecting' ? (
                                    <div className="flex flex-col items-center justify-center text-center">
                                        <Loader2 className="w-10 h-10 animate-spin text-emerald-500 mb-3" />
                                        <p className={cn("text-xs font-semibold", isDark ? "text-gray-300" : "text-gray-600")}>
                                            Scan Detected!<br />
                                            <span className="font-normal opacity-70 text-[10px]">Establishing secure session...</span>
                                        </p>
                                    </div>
                                ) : qr ? (
                                    <div className="bg-white p-4 rounded-xl shadow-lg">
                                        <QRCodeSVG value={qr} size={180} />
                                    </div>
                                ) : (
                                    <div className="text-center">
                                        <div className="mb-4 bg-gray-200 dark:bg-[#3d4148] w-48 h-48 rounded-xl animate-pulse" />
                                        <Button
                                            onClick={handleInit}
                                            disabled={loading}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                        >
                                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                                            Generate QR Code
                                        </Button>
                                    </div>
                                )}
                            </div>

                            {/* Instructions Section */}
                            <div className="flex-1 space-y-5">
                                <h3 className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>
                                    How to link your account
                                </h3>
                                <ul className="space-y-4">
                                    <StepItem number="1" text="Open WhatsApp on your smartphone" isDark={isDark} />
                                    <StepItem number="2" text="Tap Menu or Settings and select Linked Devices" isDark={isDark} />
                                    <StepItem number="3" text="Tap on Link a Device" isDark={isDark} />
                                    <StepItem number="4" text="Point your phone to this screen to capture the code" isDark={isDark} />
                                </ul>
                                {qr && (
                                    <div className="pt-4">
                                        <p className="text-xs text-amber-500 flex items-center gap-1.5 mb-2 font-medium">
                                            <AlertCircle className="w-3.5 h-3.5" />
                                            QR code updates every 30 seconds
                                        </p>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </CardContent>

            <CardFooter className={cn(
                "border-t p-4 flex justify-between items-center",
                isDark ? "bg-black/10 border-[#2d3136]" : "bg-gray-50 border-gray-100"
            )}>
                <div className="flex items-center gap-2">
                    <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                        Secured End-to-End Encryption
                    </span>
                </div>
                {(status === 'connected' || status === 'disconnected' || status === 'qr_ready' || status === 'connecting') && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleLogout}
                        disabled={loading}
                        className="text-red-500 hover:text-red-600 hover:bg-red-500/10 gap-2"
                    >
                        <LogOut className="w-4 h-4" /> {status === 'connected' ? 'Disconnect' : 'Reset Session'}
                    </Button>
                )}
            </CardFooter>
        </Card>
    );
}

function FeatureItem({ icon, title, desc, isDark }: any) {
    return (
        <div className={cn(
            "p-3 rounded-lg border",
            isDark ? "bg-[#2d3136] border-[#3d4148]" : "bg-white border-gray-100"
        )}>
            <div className="flex items-center gap-2 mb-1">
                {icon}
                <span className={cn("text-sm font-semibold", isDark ? "text-white" : "text-gray-900")}>{title}</span>
            </div>
            <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>{desc}</p>
        </div>
    );
}

function StepItem({ number, text, isDark }: any) {
    return (
        <li className="flex gap-3 items-start">
            <span className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0",
                isDark ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-emerald-100 text-emerald-700"
            )}>
                {number}
            </span>
            <span className={cn("text-sm", isDark ? "text-gray-300" : "text-gray-600")}>{text}</span>
        </li>
    );
}
