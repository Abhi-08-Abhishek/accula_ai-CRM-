import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const GATEWAY_URL = process.env.NEXT_PUBLIC_API_URL;

// Types
interface PublicReview {
    id: string;
    name: string;
    email?: string;
    company?: string;
    rating: number;
    title?: string;
    content: string;
    isPublished: boolean;
    createdAt: string;
}

interface PublicState {
    reviews: PublicReview[];
    reviewsLoading: boolean;
    submitLoading: boolean;
    error: string | null;
}

const initialState: PublicState = {
    reviews: [],
    reviewsLoading: false,
    submitLoading: false,
    error: null,
};

// Thunks
export const fetchPublicReviews = createAsyncThunk(
    'public/fetchReviews',
    async (_, { rejectWithValue }) => {
        try {
            const response = await fetch(`${GATEWAY_URL}/v1/reviews/public`);
            const data = await response.json();
            if (data.success) {
                return data.data;
            }
            return [];
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to fetch reviews');
        }
    }
);

export const submitPublicReview = createAsyncThunk(
    'public/submitReview',
    async (reviewData: { name: string; email: string; company?: string; rating: number; title?: string; content: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${GATEWAY_URL}/v1/reviews`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(reviewData),
            });
            const data = await response.json();
            if (data.success) {
                return data.data;
            }
            throw new Error(data.message || 'Failed to submit review');
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to submit review');
        }
    }
);

export const submitPublicEnquiry = createAsyncThunk(
    'public/submitEnquiry',
    async (enquiryData: { name: string; email: string; phone?: string; company?: string; message: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${GATEWAY_URL}/v1/enquiries`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(enquiryData),
            });
            const data = await response.json();
            if (data.success) {
                return data.data;
            }
            throw new Error(data.message || 'Failed to submit enquiry');
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to submit enquiry');
        }
    }
);

// Slice
const publicSlice = createSlice({
    name: 'public',
    initialState,
    reducers: {
        clearPublicError(state) {
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        // Fetch public reviews
        builder
            .addCase(fetchPublicReviews.pending, (state) => {
                state.reviewsLoading = true;
            })
            .addCase(fetchPublicReviews.fulfilled, (state, action) => {
                state.reviewsLoading = false;
                state.reviews = action.payload;
            })
            .addCase(fetchPublicReviews.rejected, (state, action) => {
                state.reviewsLoading = false;
                state.error = action.payload as string;
            });

        // Submit review
        builder
            .addCase(submitPublicReview.pending, (state) => {
                state.submitLoading = true;
            })
            .addCase(submitPublicReview.fulfilled, (state) => {
                state.submitLoading = false;
            })
            .addCase(submitPublicReview.rejected, (state, action) => {
                state.submitLoading = false;
                state.error = action.payload as string;
            });

        // Submit enquiry
        builder
            .addCase(submitPublicEnquiry.pending, (state) => {
                state.submitLoading = true;
            })
            .addCase(submitPublicEnquiry.fulfilled, (state) => {
                state.submitLoading = false;
            })
            .addCase(submitPublicEnquiry.rejected, (state, action) => {
                state.submitLoading = false;
                state.error = action.payload as string;
            });
    },
});

export const { clearPublicError } = publicSlice.actions;

// Selectors
export const selectPublicReviews = (state: { public: PublicState }) => state.public.reviews;
export const selectPublicReviewsLoading = (state: { public: PublicState }) => state.public.reviewsLoading;
export const selectPublicSubmitLoading = (state: { public: PublicState }) => state.public.submitLoading;
export const selectPublicError = (state: { public: PublicState }) => state.public.error;

export default publicSlice.reducer;
