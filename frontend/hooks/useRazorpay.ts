'use client';

import { useState, useEffect, useCallback } from 'react';

/**
 * Custom hook to manage Razorpay SDK loading state
 * 
 * Since the Razorpay script is loaded globally in the root layout with lazyOnload strategy,
 * individual pages need to check if the SDK is available before using it.
 * 
 * This hook provides:
 * - isLoaded: boolean indicating if Razorpay SDK is available
 * - error: any error that occurred during loading
 * - openCheckout: helper function to safely open Razorpay checkout
 */
export function useRazorpay() {
    const [isLoaded, setIsLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        // Check immediately if Razorpay is already available
        if (typeof window !== 'undefined' && (window as any).Razorpay) {
            setIsLoaded(true);
            return;
        }

        // If not available yet, poll for it with a timeout
        let attempts = 0;
        const maxAttempts = 100; // 10 seconds max (100 * 100ms)

        const checkRazorpay = setInterval(() => {
            attempts++;

            if (typeof window !== 'undefined' && (window as any).Razorpay) {
                setIsLoaded(true);
                clearInterval(checkRazorpay);
                return;
            }

            if (attempts >= maxAttempts) {
                setError('Failed to load payment gateway. Please refresh the page or try again later.');
                clearInterval(checkRazorpay);
            }
        }, 100);

        // Cleanup interval on unmount
        return () => clearInterval(checkRazorpay);
    }, []);

    /**
     * Opens Razorpay checkout with the provided options
     * Returns a promise that resolves with the payment response or rejects with an error
     */
    const openCheckout = useCallback((options: RazorpayOptions): Promise<RazorpayResponse> => {
        return new Promise((resolve, reject) => {
            if (!isLoaded) {
                reject(new Error('Razorpay SDK is not loaded yet'));
                return;
            }

            try {
                const rzp = new (window as any).Razorpay({
                    ...options,
                    handler: (response: RazorpayResponse) => {
                        resolve(response);
                    },
                    modal: {
                        ...options.modal,
                        ondismiss: () => {
                            options.modal?.ondismiss?.();
                            reject(new Error('Payment cancelled by user'));
                        }
                    }
                });

                rzp.on('payment.failed', (response: any) => {
                    reject(new Error(response.error?.description || 'Payment failed'));
                });

                rzp.open();
            } catch (err: any) {
                reject(new Error(err.message || 'Failed to initialize payment'));
            }
        });
    }, [isLoaded]);

    return {
        isLoaded,
        error,
        openCheckout
    };
}

// Type definitions for Razorpay
export interface RazorpayOptions {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description?: string;
    image?: string;
    order_id: string;
    prefill?: {
        name?: string;
        email?: string;
        contact?: string;
    };
    notes?: Record<string, string>;
    theme?: {
        color?: string;
    };
    modal?: {
        ondismiss?: () => void;
        confirm_close?: boolean;
        escape?: boolean;
    };
}

export interface RazorpayResponse {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}

export default useRazorpay;
