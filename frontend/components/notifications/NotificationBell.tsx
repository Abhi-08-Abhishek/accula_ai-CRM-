"use client";

import { useEffect, useState, useRef } from 'react';
import { Bell, Volume2, VolumeX } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchUnreadCount, fetchNotifications, resetNotifications } from '@/store/slices/notificationSlice';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/contexts/auth-context';
import NotificationPanel from './NotificationPanel';
import { cn } from '@/lib/utils';

export default function NotificationBell() {
    const dispatch = useAppDispatch();
    const { activeCompany } = useAuth();
    const { unreadCount, isConnected } = useAppSelector((state) => state.notifications);
    const { connect, joinCompany, requestNotificationPermission } = useSocket(activeCompany?.id);
    const [isOpen, setIsOpen] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const bellRef = useRef<HTMLDivElement>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const prevCompanyIdRef = useRef<string | null>(null);
    const audioLoadedRef = useRef<boolean>(false);

    // Lazy load audio only when needed (avoid 404 on startup)
    const playNotificationSound = () => {
        if (!soundEnabled) return;

        // Lazy initialize audio on first use
        if (!audioLoadedRef.current && typeof window !== 'undefined') {
            try {
                const audio = new Audio('/sounds/notification.mp3');
                audio.volume = 0.5;
                audio.onerror = () => {
                    audioRef.current = null;
                    audioLoadedRef.current = true; // Mark as loaded (even if failed)
                };
                audio.oncanplaythrough = () => {
                    audioLoadedRef.current = true;
                };
                audioRef.current = audio;
            } catch {
                audioRef.current = null;
                audioLoadedRef.current = true;
            }
        }

        // Play if available
        if (audioRef.current) {
            audioRef.current.play().catch(() => {
                // Autoplay might be blocked, ignore
            });
        }
    };

    // Initialize socket connection
    useEffect(() => {
        connect();
        requestNotificationPermission();
    }, [connect, requestNotificationPermission]);

    // Handle company changes - reset and refetch notifications for multi-tenant isolation
    useEffect(() => {
        if (activeCompany?.id) {
            // If company changed, reset notifications first
            if (prevCompanyIdRef.current && prevCompanyIdRef.current !== activeCompany.id) {
                dispatch(resetNotifications());
            }

            // Update prev company ref
            prevCompanyIdRef.current = activeCompany.id;

            // Join company room and fetch fresh data
            joinCompany(activeCompany.id);
            dispatch(fetchUnreadCount());
            dispatch(fetchNotifications({ limit: 10 }));
        }
    }, [activeCompany?.id, joinCompany, dispatch]);

    // Track previous unread count to detect new notifications
    const prevUnreadCountRef = useRef(unreadCount);

    // Play sound only when unread count INCREASES (new notification)
    useEffect(() => {
        if (unreadCount > prevUnreadCountRef.current && unreadCount > 0) {
            playNotificationSound();
        }
        prevUnreadCountRef.current = unreadCount;
    }, [unreadCount]);

    // Close panel when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Fetch notifications when panel opens
    const handleBellClick = () => {
        if (!isOpen) {
            dispatch(fetchNotifications({ limit: 10 }));
        }
        setIsOpen(!isOpen);
    };

    const toggleSound = (e: React.MouseEvent) => {
        e.stopPropagation();
        setSoundEnabled(!soundEnabled);
    };

    return (
        <div ref={bellRef} className="relative">
            {/* Notification Bell Button */}
            <button
                onClick={handleBellClick}
                className={cn(
                    "relative w-9 h-9 flex items-center justify-center rounded-full transition-all duration-200",
                    "hover:bg-gray-100 dark:hover:bg-[#2d3136]",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-[#1a1d21]",
                    isOpen && "bg-gray-100 dark:bg-[#2d3136]"
                )}
                aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
                <Bell className={cn(
                    "h-5 w-5 transition-colors",
                    isOpen ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-gray-400",
                    unreadCount > 0 && "animate-pulse"
                )} />

                {/* Unread Badge */}
                {unreadCount > 0 && (
                    <span className={cn(
                        "absolute flex items-center justify-center font-bold text-white bg-red-500 rounded-full",
                        "animate-in zoom-in-50 duration-200",
                        unreadCount > 9
                            ? "top-0 right-0 min-w-[18px] h-[18px] px-1 text-[10px]"
                            : "top-0.5 right-0.5 w-[16px] h-[16px] text-[10px]"
                    )}>
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}

                {/* Connection Status Indicator */}
                {isConnected && (
                    <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 rounded-full border-2 border-white dark:border-[#1a1d21]" />
                )}
            </button>

            {/* Sound Toggle (shown next to bell) */}
            <button
                onClick={toggleSound}
                className={cn(
                    "absolute -right-8 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center",
                    "rounded-full transition-all duration-200 opacity-0 group-hover:opacity-100",
                    "hover:bg-gray-100 dark:hover:bg-[#2d3136]",
                    "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                )}
                aria-label={soundEnabled ? "Mute notifications" : "Unmute notifications"}
            >
                {soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                )}
            </button>

            {/* Notification Panel */}
            {isOpen && (
                <NotificationPanel onClose={() => setIsOpen(false)} />
            )}
        </div>
    );
}
