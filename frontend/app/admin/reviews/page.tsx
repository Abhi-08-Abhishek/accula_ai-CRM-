'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminProvider, useAdmin } from '@/contexts/admin-context';
import { useTheme } from '@/contexts/theme-context';
import { AdminSidebar } from '@/components/admin-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import {
    Star, User, Building2, Clock, Loader2, Trash2,
    CheckCircle, XCircle, Eye, Filter, RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchAdminReviews, updateAdminReview, deleteAdminReview,
    selectAdminReviews, selectAdminLoading
} from '@/store/slices/adminSlice';

interface Review {
    id: string;
    name: string;
    email: string;
    company?: string;
    rating: number;
    title?: string;
    content: string;
    isApproved: boolean;
    isPublished: boolean;
    createdAt: string;
    updatedAt: string;
}

function StarRating({ rating }: { rating: number }) {
    return (
        <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    className={`w-4 h-4 ${star <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-600'}`}
                />
            ))}
        </div>
    );
}

function ReviewsContent() {
    const { admin, logout, isLoading, isAuthenticated } = useAdmin();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();
    const reviews = useAppSelector(selectAdminReviews) as unknown as Review[];
    const loading = useAppSelector(selectAdminLoading);
    const [filter, setFilter] = useState<string>('');
    const [selectedReview, setSelectedReview] = useState<Review | null>(null);

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.push('/admin');
        }
    }, [isLoading, isAuthenticated, router]);

    const loadReviews = () => {
        const params: { isApproved?: boolean; isPublished?: boolean } = {};
        if (filter === 'approved') params.isApproved = true;
        else if (filter === 'pending') params.isApproved = false;
        else if (filter === 'published') params.isPublished = true;
        dispatch(fetchAdminReviews(Object.keys(params).length > 0 ? params : undefined));
    };

    useEffect(() => {
        if (isAuthenticated) {
            loadReviews();
        }
    }, [filter, isAuthenticated, dispatch]);

    const handleUpdateReview = async (id: string, updates: { isApproved?: boolean; isPublished?: boolean }) => {
        try {
            await dispatch(updateAdminReview({ id, data: updates })).unwrap();
            loadReviews();
            if (selectedReview?.id === id) {
                setSelectedReview({ ...selectedReview, ...updates });
            }
        } catch (err) {
            console.error('Failed to update review:', err);
        }
    };

    const handleDeleteReview = async (id: string) => {
        if (!confirm('Are you sure you want to delete this review?')) return;
        try {
            await dispatch(deleteAdminReview(id)).unwrap();
            loadReviews();
            setSelectedReview(null);
        } catch (err) {
            console.error('Failed to delete review:', err);
        }
    };

    const avgRating = reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : '0';

    if (isLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto" />
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <AdminSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Reviews</h1>
                        <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Manage customer testimonials</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={loadReviews} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{admin?.email}</span>
                        <Badge className={isDark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-100 text-blue-600'}>{admin?.role}</Badge>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Stats */}
                    <div className="grid grid-cols-5 gap-4 mb-6">
                        {[
                            { label: 'Total Reviews', value: reviews.length, color: 'blue' },
                            { label: 'Average Rating', value: avgRating, color: 'amber', icon: <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> },
                            { label: 'Pending', value: reviews.filter(r => !r.isApproved).length, color: 'yellow' },
                            { label: 'Approved', value: reviews.filter(r => r.isApproved).length, color: 'emerald' },
                            { label: 'Published', value: reviews.filter(r => r.isPublished).length, color: 'purple' },
                        ].map((stat, i) => (
                            <div key={i} className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</p>
                                <div className="flex items-center gap-2">
                                    <p className={`text-2xl font-bold text-${stat.color}-500`}>{stat.value}</p>
                                    {stat.icon}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Filter */}
                    <div className="flex items-center gap-2 mb-6">
                        <Filter className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                        <select
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className={`rounded-lg px-3 py-2 text-sm border ${isDark ? 'bg-[#232629] border-[#2d3136] text-white' : 'bg-white border-gray-200 text-gray-900'}`}
                        >
                            <option value="">All Reviews</option>
                            <option value="pending">Pending Approval</option>
                            <option value="approved">Approved</option>
                            <option value="published">Published</option>
                        </select>
                    </div>

                    {/* Content */}
                    <div className="grid lg:grid-cols-2 gap-6">
                        {/* Reviews List */}
                        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                            <CardHeader>
                                <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>All Reviews</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-8">
                                        <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                                    </div>
                                ) : reviews.length === 0 ? (
                                    <p className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No reviews found</p>
                                ) : (
                                    <div className="space-y-3 max-h-[600px] overflow-y-auto">
                                        {reviews.map((review) => (
                                            <div
                                                key={review.id}
                                                onClick={() => setSelectedReview(review)}
                                                className={`p-4 rounded-lg border cursor-pointer transition-all ${selectedReview?.id === review.id
                                                    ? isDark ? 'bg-amber-500/10 border-amber-500/30' : 'bg-amber-50 border-amber-200'
                                                    : isDark ? 'bg-[#1a1d21] border-[#2d3136] hover:border-[#3d4146]' : 'bg-gray-50 border-gray-100 hover:border-gray-200'
                                                    }`}
                                            >
                                                <div className="flex items-start justify-between mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                                                            <User className="w-5 h-5 text-amber-400" />
                                                        </div>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{review.name}</p>
                                                            <StarRating rating={review.rating} />
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-col gap-1">
                                                        {review.isApproved && (
                                                            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">
                                                                Approved
                                                            </Badge>
                                                        )}
                                                        {review.isPublished && (
                                                            <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">
                                                                Published
                                                            </Badge>
                                                        )}
                                                        {!review.isApproved && (
                                                            <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-xs">
                                                                Pending
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </div>
                                                {review.title && <p className={`font-medium text-sm mb-1 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>{review.title}</p>}
                                                <p className={`text-sm line-clamp-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{review.content}</p>
                                                <p className={`text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    {format(new Date(review.createdAt), 'MMM d, yyyy')}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Review Details */}
                        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                            <CardHeader>
                                <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>Review Details</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {selectedReview ? (
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-16 h-16 rounded-full bg-amber-500/20 flex items-center justify-center">
                                                <User className="w-8 h-8 text-amber-400" />
                                            </div>
                                            <div>
                                                <p className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedReview.name}</p>
                                                <StarRating rating={selectedReview.rating} />
                                            </div>
                                        </div>

                                        <div className={`space-y-3 p-4 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                            <div className="flex items-center gap-2 text-sm">
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Email:</span>
                                                <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedReview.email}</span>
                                            </div>
                                            {selectedReview.company && (
                                                <div className="flex items-center gap-2 text-sm">
                                                    <Building2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                    <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedReview.company}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center gap-2 text-sm">
                                                <Clock className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                    {format(new Date(selectedReview.createdAt), 'MMMM d, yyyy h:mm a')}
                                                </span>
                                            </div>
                                        </div>

                                        <div className={`p-4 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                            {selectedReview.title && (
                                                <p className={`font-medium mb-2 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>"{selectedReview.title}"</p>
                                            )}
                                            <p className={`whitespace-pre-wrap ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedReview.content}</p>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                onClick={() => handleUpdateReview(selectedReview.id, { isApproved: !selectedReview.isApproved })}
                                                className={selectedReview.isApproved ? 'bg-red-600' : 'bg-emerald-600'}
                                            >
                                                {selectedReview.isApproved ? (
                                                    <><XCircle className="w-4 h-4 mr-1" /> Reject</>
                                                ) : (
                                                    <><CheckCircle className="w-4 h-4 mr-1" /> Approve</>
                                                )}
                                            </Button>
                                            <Button
                                                size="sm"
                                                onClick={() => handleUpdateReview(selectedReview.id, { isPublished: !selectedReview.isPublished })}
                                                disabled={!selectedReview.isApproved}
                                                className={selectedReview.isPublished ? 'bg-gray-600' : 'bg-purple-600'}
                                            >
                                                {selectedReview.isPublished ? 'Unpublish' : 'Publish'}
                                            </Button>
                                        </div>

                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => handleDeleteReview(selectedReview.id)}
                                            className="w-full"
                                        >
                                            <Trash2 className="w-4 h-4 mr-2" />
                                            Delete Review
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="text-center py-12">
                                        <Eye className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Select a review to view details</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </div>
    );
}

export default function ReviewsPage() {
    return (
        <AdminProvider>
            <ReviewsContent />
        </AdminProvider>
    );
}
