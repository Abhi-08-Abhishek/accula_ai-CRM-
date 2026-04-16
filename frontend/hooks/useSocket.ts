"use client";

import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAppDispatch } from '@/store/hooks';
import { addNotification, setConnected } from '@/store/slices/notificationSlice';
import type { Notification } from '@/store/slices/notificationSlice';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/v1', '') || '';

export function useSocket(companyId?: string) {
    const dispatch = useAppDispatch();
    const socketRef = useRef<Socket | null>(null);
    const currentCompanyId = useRef<string | undefined>(undefined);
    const pendingCompanyId = useRef<string | undefined>(undefined);

    const connect = useCallback(() => {
        // Get token from localStorage
        const employeeToken = typeof window !== 'undefined' ? localStorage.getItem('employeeToken') : null;
        const adminToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        const token = employeeToken || adminToken;

        if (!token) {
            console.warn('No token found, Socket.IO connection skipped');
            return;
        }

        // Avoid duplicate connections
        if (socketRef.current?.connected) {
            console.log('Socket already connected');
            return;
        }

        // Create socket connection
        socketRef.current = io(SOCKET_URL, {
            auth: { token },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
        });

        // Connection event handlers
        socketRef.current.on('connect', () => {
            console.log('Socket.IO connected:', socketRef.current?.id);
            dispatch(setConnected(true));

            // If we have a companyId or pending companyId, join the company room
            const companyToJoin = pendingCompanyId.current || companyId;
            if (companyToJoin && currentCompanyId.current !== companyToJoin) {
                socketRef.current?.emit('join_company', companyToJoin);
                currentCompanyId.current = companyToJoin;
                pendingCompanyId.current = undefined;
            }
        });

        socketRef.current.on('disconnect', (reason) => {
            console.log('Socket.IO disconnected:', reason);
            dispatch(setConnected(false));
        });

        socketRef.current.on('connect_error', (error) => {
            console.error('Socket.IO connection error:', error.message);
            dispatch(setConnected(false));
        });

        // Listen for company joined confirmation
        socketRef.current.on('company_joined', (data: { companyId: string }) => {
            console.log('Joined company room:', data.companyId);
        });

        // Listen for new notifications
        socketRef.current.on('new_notification', (notification: Notification) => {
            console.log('New notification received:', notification);
            dispatch(addNotification(notification));

            // Optional: Show browser notification if supported
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(notification.title, {
                    body: notification.message,
                    icon: '/favicon.ico',
                });
            }
        });

        // Listen for notification read confirmation
        socketRef.current.on('notification_read', (data: { notificationId: string }) => {
            console.log('Notification marked as read:', data.notificationId);
        });

        // Ping-pong for connection health
        socketRef.current.on('pong', () => {
            console.log('Pong received from server');
        });

    }, [dispatch, companyId]);

    // Join company room when companyId changes
    const joinCompany = useCallback((newCompanyId: string) => {
        // If socket not connected, queue the join for when it connects
        if (!socketRef.current?.connected) {
            pendingCompanyId.current = newCompanyId;
            return;
        }

        if (currentCompanyId.current === newCompanyId) {
            return;
        }

        socketRef.current.emit('join_company', newCompanyId);
        currentCompanyId.current = newCompanyId;
    }, []);

    // Effect to handle company changes
    useEffect(() => {
        if (companyId && socketRef.current?.connected && currentCompanyId.current !== companyId) {
            joinCompany(companyId);
        }
    }, [companyId, joinCompany]);

    const disconnect = useCallback(() => {
        if (socketRef.current) {
            socketRef.current.disconnect();
            socketRef.current = null;
            currentCompanyId.current = undefined;
            dispatch(setConnected(false));
        }
    }, [dispatch]);

    const emit = useCallback((event: string, data?: any) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit(event, data);
        } else {
            console.warn('Socket not connected, cannot emit:', event);
        }
    }, []);

    // Ping server periodically to keep connection alive
    const ping = useCallback(() => {
        emit('ping');
    }, [emit]);

    // Request browser notification permission
    const requestNotificationPermission = useCallback(async () => {
        if ('Notification' in window && Notification.permission === 'default') {
            await Notification.requestPermission();
        }
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            disconnect();
        };
    }, [disconnect]);

    return {
        socket: socketRef.current,
        isConnected: socketRef.current?.connected || false,
        connect,
        disconnect,
        emit,
        ping,
        joinCompany,
        requestNotificationPermission,
    };
}

export default useSocket;

