"use client";

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/v1', '') || '';

interface LocationUpdate {
    shipmentId: string;
    shipmentNumber: string;
    latitude: number;
    longitude: number;
    heading?: number;
    speed?: number;
    status: string;
    timestamp: string;
}

interface StatusUpdate {
    shipmentId: string;
    shipmentNumber: string;
    status: string;
    previousStatus?: string;
    timestamp: string;
}

/**
 * Hook for real-time logistics tracking via Socket.IO
 */
export function useLogisticsSocket() {
    const socketRef = useRef<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [locations, setLocations] = useState<Map<string, LocationUpdate>>(new Map());
    const listenersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());

    const connect = useCallback(() => {
        const employeeToken = typeof window !== 'undefined' ? localStorage.getItem('employeeToken') : null;
        const adminToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        const token = employeeToken || adminToken;

        if (!token) {
            console.warn('[LogisticsSocket] No token, skipping connection');
            return;
        }

        if (socketRef.current?.connected) {
            return;
        }

        socketRef.current = io(SOCKET_URL, {
            auth: { token },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
        });

        socketRef.current.on('connect', () => {
            console.log('[LogisticsSocket] Connected');
            setIsConnected(true);
        });

        socketRef.current.on('disconnect', () => {
            console.log('[LogisticsSocket] Disconnected');
            setIsConnected(false);
        });

        // Listen for location updates (company-wide logistics room)
        socketRef.current.on('shipment:locationUpdate', (data: LocationUpdate) => {
            setLocations(prev => {
                const updated = new Map(prev);
                updated.set(data.shipmentId, data);
                return updated;
            });

            // Notify listeners
            listenersRef.current.get('locationUpdate')?.forEach(cb => cb(data));
        });

        // Listen for status updates
        socketRef.current.on('shipment:status', (data: StatusUpdate) => {
            listenersRef.current.get('statusUpdate')?.forEach(cb => cb(data));
        });

        // Listen for individual shipment location (when subscribed to specific shipment)
        socketRef.current.on('shipment:location', (data: LocationUpdate) => {
            setLocations(prev => {
                const updated = new Map(prev);
                updated.set(data.shipmentId, data);
                return updated;
            });
            listenersRef.current.get('shipmentLocation')?.forEach(cb => cb(data));
        });

    }, []);

    const disconnect = useCallback(() => {
        socketRef.current?.disconnect();
        socketRef.current = null;
        setIsConnected(false);
    }, []);

    // Subscribe to company-wide logistics updates
    const subscribeToLogistics = useCallback(() => {
        socketRef.current?.emit('subscribe:logistics');
    }, []);

    const unsubscribeFromLogistics = useCallback(() => {
        socketRef.current?.emit('unsubscribe:logistics');
    }, []);

    // Subscribe to specific shipment
    const subscribeToShipment = useCallback((shipmentId: string) => {
        socketRef.current?.emit('subscribe:shipment', shipmentId);
    }, []);

    const unsubscribeFromShipment = useCallback((shipmentId: string) => {
        socketRef.current?.emit('unsubscribe:shipment', shipmentId);
    }, []);

    // Add event listener
    const on = useCallback((event: string, callback: (data: any) => void) => {
        if (!listenersRef.current.has(event)) {
            listenersRef.current.set(event, new Set());
        }
        listenersRef.current.get(event)!.add(callback);

        // Return cleanup function
        return () => {
            listenersRef.current.get(event)?.delete(callback);
        };
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            disconnect();
        };
    }, [disconnect]);

    return {
        isConnected,
        connect,
        disconnect,
        subscribeToLogistics,
        unsubscribeFromLogistics,
        subscribeToShipment,
        unsubscribeFromShipment,
        locations,
        on,
    };
}

export default useLogisticsSocket;
