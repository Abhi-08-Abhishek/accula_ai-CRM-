'use client';

import { useEffect, useState } from 'react';
import { X, Clock, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchSubscription, selectSubscription } from '@/store/slices/subscriptionSlice';

interface TrialBannerProps {
    companyId?: string;
}

export default function TrialBanner({ companyId }: TrialBannerProps) {
    const dispatch = useAppDispatch();
    const subscription = useAppSelector(selectSubscription);
    const [daysRemaining, setDaysRemaining] = useState<number>(0);
    const [show, setShow] = useState(true);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        dispatch(fetchSubscription({}));
    }, [dispatch]);

    // Calculate days remaining when subscription changes
    useEffect(() => {
        if (subscription) {
            setLoading(false);
            if (subscription.status === 'Trialing' && subscription.trialEnd) {
                const trialEnd = new Date(subscription.trialEnd);
                const now = new Date();
                const diff = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                setDaysRemaining(Math.max(0, diff));
            }
        }
    }, [subscription]);

    if (loading || !show || !subscription || subscription.status !== 'Trialing') {
        return null;
    }

    const progress = ((30 - daysRemaining) / 30) * 100;
    const isUrgent = daysRemaining <= 3;

    return (
        <Alert
            className={`relative ${isUrgent
                ? 'bg-red-50 border-red-200'
                : 'bg-blue-50 border-blue-200'
                }`}
        >
            <button
                onClick={() => setShow(false)}
                className="absolute top-2 right-2 text-gray-400 hover:text-gray-600"
            >
                <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-4 pr-8">
                <div className={`mt-0.5 ${isUrgent ? 'text-red-600' : 'text-blue-600'}`}>
                    {isUrgent ? (
                        <Zap className="w-5 h-5" />
                    ) : (
                        <Clock className="w-5 h-5" />
                    )}
                </div>

                <div className="flex-1">
                    <AlertDescription>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="font-semibold">
                                    {isUrgent ? (
                                        <span className="text-red-700">
                                            ⚠️ Your trial ends in {daysRemaining} day{daysRemaining !== 1 ? 's' : ''}!
                                        </span>
                                    ) : (
                                        <span className="text-blue-700">
                                            🎉 {daysRemaining} days left in your free trial
                                        </span>
                                    )}
                                </span>
                                <Button
                                    size="sm"
                                    variant={isUrgent ? 'destructive' : 'default'}
                                    onClick={() => (window.location.href = '/pricing')}
                                >
                                    Upgrade Now
                                </Button>
                            </div>

                            <div className="space-y-1">
                                <Progress
                                    value={progress}
                                    className={cn("h-2", isUrgent ? "bg-red-100" : "bg-blue-100")}
                                    indicatorClassName={isUrgent ? "bg-red-600" : "bg-blue-600"}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Trial{' '}
                                    {subscription.trialEnd && (
                                        <>
                                            Ends on {new Date(subscription.trialEnd).toLocaleDateString()}
                                        </>
                                    )}
                                </p>
                            </div>

                            {isUrgent && (
                                <p className="text-sm text-red-600 mt-2">
                                    Don't lose access to your data! Subscribe now to continue using
                                    all features.
                                </p>
                            )}
                        </div>
                    </AlertDescription>
                </div>
            </div>
        </Alert>
    );
}
