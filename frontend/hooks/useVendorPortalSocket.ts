"use client";

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/v1', '') || '';

interface LocationUpdate {
    shipmentId: string;
    latitude: number;
    longitude: number;
    heading?: number;
    speed?: number;
    status?: string;
    timestamp: string;
    distanceRemaining?: number;
}

/**
 * Socket hook for vendor portal real-time shipment tracking
 */
export function useVendorPortalSocket() {
    const socketRef = useRef<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [lastLocation, setLastLocation] = useState<LocationUpdate | null>(null);
    const listenersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());

    const connect = useCallback(() => {
        // Get vendor portal token
        const vendorPortalToken = typeof window !== 'undefined' ? localStorage.getItem('vendorPortalToken') : null;

        if (!vendorPortalToken) {
            console.warn('[VendorPortalSocket] No vendor portal token, skipping connection');
            return;
        }

        if (socketRef.current?.connected) {
            return;
        }

        socketRef.current = io(SOCKET_URL, {
            auth: { token: vendorPortalToken },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
        });

        socketRef.current.on('connect', () => {
            console.log('[VendorPortalSocket] Connected');
            setIsConnected(true);
        });

        socketRef.current.on('disconnect', () => {
            console.log('[VendorPortalSocket] Disconnected');
            setIsConnected(false);
        });

        // Listen for shipment location updates
        socketRef.current.on('shipment:location', (data: LocationUpdate) => {
            setLastLocation(data);
            listenersRef.current.get('location')?.forEach(cb => cb(data));
        });

        // Listen for status updates
        socketRef.current.on('shipment:status', (data: any) => {
            listenersRef.current.get('status')?.forEach(cb => cb(data));
        });

    }, []);

    const disconnect = useCallback(() => {
        socketRef.current?.disconnect();
        socketRef.current = null;
        setIsConnected(false);
    }, []);

    // Subscribe to specific shipment updates
    const subscribeToShipment = useCallback((shipmentId: string) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit('subscribe:shipment', shipmentId);
            console.log('[VendorPortalSocket] Subscribed to shipment:', shipmentId);
        }
    }, []);

    const unsubscribeFromShipment = useCallback((shipmentId: string) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit('unsubscribe:shipment', shipmentId);
        }
    }, []);

    // Add event listener
    const on = useCallback((event: string, callback: (data: any) => void) => {
        if (!listenersRef.current.has(event)) {
            listenersRef.current.set(event, new Set());
        }
        listenersRef.current.get(event)!.add(callback);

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
        subscribeToShipment,
        unsubscribeFromShipment,
        lastLocation,
        on,
    };
}

export default useVendorPortalSocket;
