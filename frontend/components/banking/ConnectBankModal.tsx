'use client';

import { useState, useEffect } from 'react';
import { useTheme } from '@/contexts/theme-context';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { createAAConsent, clearConsentUrl } from '@/store/slices/bankingSlice';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Building2, Shield, ArrowRight, Loader2, Smartphone } from 'lucide-react';

interface ConnectBankModalProps {
    open: boolean;
    onClose: () => void;
}

export function ConnectBankModal({ open, onClose }: ConnectBankModalProps) {
    const dispatch = useAppDispatch();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();

    const [mobileNumber, setMobileNumber] = useState('');
    const { consentLoading, consentUrl, error } = useAppSelector((state) => state.banking);

    // Redirect when consent URL is received
    useEffect(() => {
        if (consentUrl) {
            toast({
                title: 'Redirecting to consent page',
                description: 'Please approve access to your bank data',
            });
            // Open consent URL in new tab
            window.open(consentUrl, '_blank');
            dispatch(clearConsentUrl());
            onClose();
        }
    }, [consentUrl, dispatch, onClose, toast]);

    // Show error toast
    useEffect(() => {
        if (error) {
            toast({
                title: 'Error',
                description: error,
                variant: 'destructive',
            });
        }
    }, [error, toast]);

    const handleConnect = () => {
        if (!mobileNumber || mobileNumber.length !== 10) {
            toast({
                title: 'Invalid mobile number',
                description: 'Please enter a valid 10-digit mobile number',
                variant: 'destructive',
            });
            return;
        }
        dispatch(createAAConsent(mobileNumber));
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className={`sm:max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                <DialogHeader>
                    <DialogTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : ''}`}>
                        <Building2 className="w-5 h-5 text-blue-500" />
                        Connect Bank Account
                    </DialogTitle>
                    <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                        Securely link your bank account using Account Aggregator (AA) framework.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    {/* Security Info */}
                    <div className={`p-4 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-blue-50'}`}>
                        <div className="flex items-start gap-3">
                            <Shield className={`w-5 h-5 mt-0.5 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                            <div>
                                <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    RBI Approved & Secure
                                </p>
                                <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                    Your data is encrypted and you control what's shared. You can revoke access anytime.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Mobile Number Input */}
                    <div className="space-y-2">
                        <Label htmlFor="mobile" className={isDark ? 'text-gray-300' : ''}>
                            <div className="flex items-center gap-2">
                                <Smartphone className="w-4 h-4" />
                                Registered Mobile Number
                            </div>
                        </Label>
                        <div className="flex gap-2">
                            <span className={`flex items-center px-3 rounded-l-md border ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-gray-400' : 'bg-gray-100 border-gray-300'}`}>
                                +91
                            </span>
                            <Input
                                id="mobile"
                                type="tel"
                                placeholder="Enter 10-digit number"
                                value={mobileNumber}
                                onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                className={`flex-1 rounded-l-none ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}
                            />
                        </div>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                            This should be the mobile number linked to your bank account
                        </p>
                    </div>

                    {/* How it works */}
                    <div className={`text-xs space-y-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                        <p className="font-medium">How it works:</p>
                        <ol className="list-decimal list-inside space-y-1">
                            <li>Enter your mobile number</li>
                            <li>You'll be redirected to your bank's consent page</li>
                            <li>Approve access using OTP or net banking</li>
                            <li>Transactions will be synced automatically</li>
                        </ol>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose} className={isDark ? 'border-[#3d4148]' : ''}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConnect}
                        disabled={consentLoading || !mobileNumber}
                        className="bg-blue-600 hover:bg-blue-700"
                    >
                        {consentLoading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Connecting...
                            </>
                        ) : (
                            <>
                                Continue
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
