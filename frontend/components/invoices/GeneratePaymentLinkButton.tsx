/**
 * Generate Payment Link Button Component
 * Allows users to generate Razorpay payment links for invoices
 */

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Link2, Copy, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface GeneratePaymentLinkButtonProps {
    invoiceId: string;
    onLinkGenerated?: (link: string) => void;
    variant?: 'default' | 'outline' | 'secondary';
    size?: 'default' | 'sm' | 'lg';
}

export function GeneratePaymentLinkButton({
    invoiceId,
    onLinkGenerated,
    variant = 'default',
    size = 'default',
}: GeneratePaymentLinkButtonProps) {
    const [isGenerating, setIsGenerating] = useState(false);
    const [paymentLink, setPaymentLink] = useState<string | null>(null);
    const [isCopied, setIsCopied] = useState(false);

    const handleGenerateLink = async () => {
        setIsGenerating(true);

        try {
            const response = await fetch(`/api/v1/invoices/${invoiceId}/payment-link`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            });

            const data = await response.json();

            if (data.success && data.paymentLink) {
                setPaymentLink(data.paymentLink);
                toast.success('Payment link generated successfully!');

                // Auto-copy to clipboard
                await navigator.clipboard.writeText(data.paymentLink);
                setIsCopied(true);
                toast.info('Link copied to clipboard');

                setTimeout(() => setIsCopied(false), 3000);

                if (onLinkGenerated) {
                    onLinkGenerated(data.paymentLink);
                }
            } else {
                toast.error(data.message || 'Failed to generate payment link');
            }
        } catch (error) {
            console.error('Payment link generation error:', error);
            toast.error('Failed to generate payment link');
        } finally {
            setIsGenerating(false);
        }
    };

    const handleCopyLink = async () => {
        if (paymentLink) {
            await navigator.clipboard.writeText(paymentLink);
            setIsCopied(true);
            toast.success('Link copied to clipboard');
            setTimeout(() => setIsCopied(false), 3000);
        }
    };

    if (paymentLink) {
        return (
            <div className="flex items-center gap-2">
                <div className="flex-1 p-2 bg-green-50 border border-green-200 rounded-md">
                    <p className="text-xs text-green-600 font-medium mb-1">Payment Link</p>
                    <p className="text-sm text-green-900 truncate">{paymentLink}</p>
                </div>
                <Button
                    size={size}
                    variant="outline"
                    onClick={handleCopyLink}
                    className="flex items-center gap-2"
                >
                    {isCopied ? (
                        <>
                            <Check className="h-4 w-4 text-green-600" />
                            Copied
                        </>
                    ) : (
                        <>
                            <Copy className="h-4 w-4" />
                            Copy
                        </>
                    )}
                </Button>
            </div>
        );
    }

    return (
        <Button
            size={size}
            variant={variant}
            onClick={handleGenerateLink}
            disabled={isGenerating}
            className="flex items-center gap-2"
        >
            {isGenerating ? (
                <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                </>
            ) : (
                <>
                    <Link2 className="h-4 w-4" />
                    Generate Payment Link
                </>
            )}
        </Button>
    );
}
