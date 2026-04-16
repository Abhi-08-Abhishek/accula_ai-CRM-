'use client';

import Script from 'next/script';
import './globals.css';
import { AuthProvider } from '@/contexts/auth-context';
import { ThemeProvider } from '@/contexts/theme-context';
import { Provider } from 'react-redux';
import { store } from '@/store/store';
import { Toaster } from '@/components/ui/toaster';
import { KeyboardShortcuts } from '@/components/keyboard-shortcuts';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Google Fonts - loaded at runtime instead of build time for Docker compatibility */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap"
          rel="stylesheet"
        />
        {/* Razorpay Script */}
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />
      </head>
      <body className="font-inter" suppressHydrationWarning>
        <ErrorBoundary>
          <ThemeProvider>
            <Provider store={store}>
              <AuthProvider>
                <KeyboardShortcuts>
                  {children}
                </KeyboardShortcuts>
                <Toaster />
              </AuthProvider>
            </Provider>
          </ThemeProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
