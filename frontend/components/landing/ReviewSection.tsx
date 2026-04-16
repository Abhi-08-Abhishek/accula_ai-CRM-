'use client';

import { useState, useEffect } from 'react';
import { Star, Quote, User, Building2, Send, Loader2, CheckCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchPublicReviews, submitPublicReview,
    selectPublicReviews, selectPublicReviewsLoading, selectPublicSubmitLoading
} from '@/store/slices/publicSlice';

interface Review {
    id: string;
    name: string;
    company?: string;
    rating: number;
    title?: string;
    content: string;
    createdAt: string;
}

// Review Form Modal - Light Theme
function ReviewFormModal({ isOpen, onClose, onSuccess, dispatch }: { isOpen: boolean; onClose: () => void; onSuccess: () => void; dispatch: any }) {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        company: '',
        rating: 5,
        title: '',
        content: ''
    });
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            await dispatch(submitPublicReview(formData)).unwrap();
            setSuccess(true);
            setTimeout(() => {
                setSuccess(false);
                onSuccess();
                onClose();
            }, 2500);
        } catch (err: any) {
            setError(err || 'Failed to submit review');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={onClose}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
            >
                <div className="bg-[#0078d4] px-6 py-4 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-white">Write a Review</h2>
                        <p className="text-blue-100 text-sm">Share your experience</p>
                    </div>
                    <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30">
                        <X className="w-4 h-4 text-white" />
                    </button>
                </div>

                {success ? (
                    <div className="p-8 text-center">
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                            <CheckCircle className="w-8 h-8 text-emerald-600" />
                        </motion.div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Thank You!</h3>
                        <p className="text-gray-600">Your review is pending approval.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

                        <input type="text" value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="Your Name *" required className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:border-[#0078d4] focus:outline-none" />
                        <input type="email" value={formData.email} onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))} placeholder="Email *" required className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:border-[#0078d4] focus:outline-none" />
                        <input type="text" value={formData.company} onChange={(e) => setFormData(p => ({ ...p, company: e.target.value }))} placeholder="Company (optional)" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:border-[#0078d4] focus:outline-none" />

                        {/* Star Rating */}
                        <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-600">Rating:</span>
                            <div className="flex gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button key={star} type="button" onClick={() => setFormData(p => ({ ...p, rating: star }))} className="focus:outline-none">
                                        <Star className={`w-6 h-6 ${star <= formData.rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`} />
                                    </button>
                                ))}
                            </div>
                        </div>

                        <input type="text" value={formData.title} onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))} placeholder="Review Title (optional)" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:border-[#0078d4] focus:outline-none" />
                        <textarea value={formData.content} onChange={(e) => setFormData(p => ({ ...p, content: e.target.value }))} placeholder="Your Review *" required rows={4} className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:border-[#0078d4] focus:outline-none resize-none" />

                        <Button type="submit" disabled={loading} className="w-full bg-[#0078d4] hover:bg-[#006abc] text-white py-6">
                            {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Submitting...</> : <><Send className="w-4 h-4 mr-2" />Submit Review</>}
                        </Button>
                    </form>
                )}
            </motion.div>
        </div>
    );
}

// Star Rating Display
function StarRating({ rating }: { rating: number }) {
    return (
        <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} className={`w-4 h-4 ${star <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`} />
            ))}
        </div>
    );
}

// Review Card - Light Theme
function ReviewCard({ review, index }: { review: Review; index: number }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.1 }}
            className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm hover:shadow-md hover:border-[#0078d4]/30 transition-all"
        >
            <Quote className="w-8 h-8 text-[#0078d4]/20 mb-4" />
            {review.title && <h4 className="text-lg font-semibold text-gray-900 mb-2">{review.title}</h4>}
            <p className="text-gray-600 mb-4 line-clamp-4">{review.content}</p>

            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#0078d4] flex items-center justify-center">
                        <User className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <p className="text-gray-900 font-medium text-sm">{review.name}</p>
                        {review.company && (
                            <p className="text-gray-500 text-xs flex items-center gap-1">
                                <Building2 className="w-3 h-3" /> {review.company}
                            </p>
                        )}
                    </div>
                </div>
                <StarRating rating={review.rating} />
            </div>
        </motion.div>
    );
}

// Main Review Section - Light Theme
export default function ReviewSection() {
    const dispatch = useAppDispatch();
    const reviews = useAppSelector(selectPublicReviews);
    const loading = useAppSelector(selectPublicReviewsLoading);
    const [showModal, setShowModal] = useState(false);

    const loadReviews = () => {
        dispatch(fetchPublicReviews());
    };

    useEffect(() => {
        loadReviews();
    }, [dispatch]);

    // Show placeholder reviews if none from database
    const displayReviews = reviews.length > 0 ? reviews : [
        { id: '1', name: 'Rajesh Kumar', company: 'Tech Solutions India', rating: 5, title: 'Best GST Software!', content: 'Accula has completely transformed how we manage our invoices and GST compliance. The AI assistant is incredibly helpful.', createdAt: new Date().toISOString() },
        { id: '2', name: 'Priya Sharma', company: 'Creative Designs', rating: 5, title: 'Excellent Support', content: 'The reminder system has helped us recover so many pending payments. Customer support team is amazing and always ready to help.', createdAt: new Date().toISOString() },
        { id: '3', name: 'Amit Patel', company: 'Global Traders', rating: 4, title: 'Great Value', content: 'Very affordable compared to other accounting software. The GST reports are automatically generated which saves us hours of work.', createdAt: new Date().toISOString() },
    ];

    return (
        <section className="py-24 px-4 bg-gray-50">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="text-center mb-12">
                    <Badge className="mb-4 bg-[#0078d4]/10 text-[#0078d4] border-[#0078d4]/20">
                        <Star className="w-3 h-3 mr-1 fill-[#0078d4]" /> Customer Reviews
                    </Badge>
                    <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                        Loved by <span className="text-[#0078d4]">10,000+ Businesses</span>
                    </h2>
                    <p className="text-gray-600 max-w-2xl mx-auto">
                        See what our customers are saying about Accula
                    </p>
                </div>

                {/* Reviews Grid */}
                {loading ? (
                    <div className="flex justify-center py-12">
                        <Loader2 className="w-8 h-8 text-[#0078d4] animate-spin" />
                    </div>
                ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                        {displayReviews.map((review, index) => (
                            <ReviewCard key={review.id} review={review} index={index} />
                        ))}
                    </div>
                )}

                {/* Write Review Button */}
                <div className="text-center">
                    <Button
                        onClick={() => setShowModal(true)}
                        size="lg"
                        className="bg-[#0078d4] hover:bg-[#006abc] text-white font-semibold shadow-lg"
                    >
                        <Star className="w-4 h-4 mr-2" />
                        Write a Review
                    </Button>
                </div>

                {/* Review Modal */}
                <AnimatePresence>
                    {showModal && (
                        <ReviewFormModal
                            isOpen={showModal}
                            onClose={() => setShowModal(false)}
                            onSuccess={loadReviews}
                            dispatch={dispatch}
                        />
                    )}
                </AnimatePresence>
            </div>
        </section>
    );
}
