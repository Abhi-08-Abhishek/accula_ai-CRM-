import axios, { AxiosError, AxiosInstance } from 'axios';
import { toast } from '@/components/ui/use-toast';

/**
 * API Error Interceptor
 * Handles API errors globally and shows user-friendly messages
 */

interface ApiError {
    message: string;
    code?: string;
    status?: number;
    details?: any;
}

/**
 * Extract user-friendly error message from API response
 */
function getErrorMessage(error: AxiosError): string {
    const response = error.response;

    // Network error
    if (!response) {
        return 'Network error. Please check your internet connection.';
    }

    // Extract message from response
    const data: any = response.data;

    // Priority 1: Custom validation errors from API
    if (data?.errors && Array.isArray(data.errors)) {
        const fieldErrors = data.errors
            .map((err: any) => {
                const fieldName = err.field ? `${err.field}: ` : '';
                return `• ${fieldName}${err.message}`;
            })
            .join('\n');
        return fieldErrors || data.message || 'Validation failed';
    }

    // Priority 2: Custom error message from API
    if (data?.message) {
        return data.message;
    }

    // Priority 3: Error description
    if (data?.error) {
        return typeof data.error === 'string' ? data.error : data.error.message;
    }

    // Priority 4: Status-based messages
    switch (response.status) {
        case 400:
            return 'Invalid request. Please check your input.';
        case 401:
            return 'Session expired. Please login again.';
        case 403:
            return 'You don\'t have permission to perform this action.';
        case 404:
            return 'The requested resource was not found.';
        case 409:
            return 'This action conflicts with existing data.';
        case 422:
            return 'Validation failed. Please check your input.';
        case 429:
            return 'Too many requests. Please try again later.';
        case 500:
            return 'Server error. Our team has been notified.';
        case 502:
        case 503:
        case 504:
            return 'Service temporarily unavailable. Please try again.';
        default:
            return 'An unexpected error occurred. Please try again.';
    }
}

/**
 * Setup API error interceptor
 */
export function setupApiInterceptor(axiosInstance: AxiosInstance) {
    // Request interceptor (for adding auth tokens, etc.)
    axiosInstance.interceptors.request.use(
        (config) => {
            // Add timestamp to prevent caching
            if (config.method === 'get') {
                config.params = {
                    ...config.params,
                    _t: Date.now(),
                };
            }
            return config;
        },
        (error) => {
            return Promise.reject(error);
        }
    );

    // Response interceptor (for error handling)
    axiosInstance.interceptors.response.use(
        (response) => {
            // Success response - return as is
            return response;
        },
        (error: AxiosError) => {
            // Handle errors
            const errorMessage = getErrorMessage(error);
            const status = error.response?.status;

            // Don't show toast for certain status codes (handled by components)
            const silentErrors = [401]; // Login page handles 401

            // Disable global toast if 'silent' flag is present in config
            const isSilent = (error.config as any)?.silent;

            if (!silentErrors.includes(status || 0) && !isSilent) {
                // Show error toast
                toast({
                    title: 'Error',
                    description: errorMessage,
                    variant: 'destructive',
                });
            }

            // Handle 401 - Redirect to login
            if (status === 401) {
                // Clear tokens
                localStorage.removeItem('token');
                localStorage.removeItem('refreshToken');
                localStorage.removeItem('user');

                // Redirect to login (only if not already on login page)
                if (!window.location.pathname.includes('/login')) {
                    window.location.href = '/login';
                }
            }

            // Log error in development
            if (process.env.NODE_ENV === 'development') {
                console.error('API Error:', {
                    url: error.config?.url,
                    method: error.config?.method,
                    status: error.response?.status,
                    message: errorMessage,
                    data: error.response?.data,
                });
            }

            // Log to error tracking in production
            if (process.env.NODE_ENV === 'production') {
                // TODO: Send to error tracking service
                // Sentry.captureException(error, {
                //   extra: {
                //     url: error.config?.url,
                //     method: error.config?.method,
                //     status: error.response?.status,
                //   },
                // });
            }

            return Promise.reject(error);
        }
    );
}

/**
 * Create API error object
 */
export function createApiError(error: AxiosError): ApiError {
    return {
        message: getErrorMessage(error),
        code: error.code,
        status: error.response?.status,
        details: error.response?.data,
    };
}

/**
 * Check if error is a specific type
 */
export function isNetworkError(error: AxiosError): boolean {
    return !error.response;
}

export function isAuthError(error: AxiosError): boolean {
    return error.response?.status === 401;
}

export function isValidationError(error: AxiosError): boolean {
    return error.response?.status === 422 || error.response?.status === 400;
}

export function isServerError(error: AxiosError): boolean {
    const status = error.response?.status || 0;
    return status >= 500 && status < 600;
}
