import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

interface PaymentItem {
    title: string;
    quantity: number;
    rate: number;
    gstRate: number;
}

interface PaymentInvoice {
    invoiceNumber: string;
    totalAmount: number;
    issueDate: string;
    dueDate: string;
    items: PaymentItem[];
    customer: {
        name: string;
        email: string;
        phone: string;
    };
    company: {
        name: string;
        email: string;
        phone: string;
        logoUrl?: string;
    };
}

interface PaymentData {
    invoice: PaymentInvoice;
    payment: {
        orderId: string;
        amount: number;
    };
    razorpayKey: string;
}

interface PaymentState {
    paymentData: PaymentData | null;
    loading: boolean;
    error: string | null;
    processing: boolean;
}

const initialState: PaymentState = {
    paymentData: null,
    loading: false,
    error: null,
    processing: false,
};

// Async thunk to fetch payment details
export const fetchPaymentDetails = createAsyncThunk(
    'payment/fetchDetails',
    async (token: string, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/v1/payment/pay/${token}`);
            const data = await response.json();

            if (!data.success) {
                return rejectWithValue(data.message);
            }

            return data.data;
        } catch (error: any) {
            return rejectWithValue(error.message || 'Failed to load payment details');
        }
    }
);

// Async thunk to verify payment
export const verifyPayment = createAsyncThunk(
    'payment/verify',
    async (paymentResponse: any, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/v1/payment/verify-payment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(paymentResponse),
            });

            const result = await response.json();

            if (!result.success) {
                return rejectWithValue('Payment verification failed');
            }

            return result;
        } catch (error: any) {
            return rejectWithValue(error.message || 'Payment verification failed');
        }
    }
);

const paymentSlice = createSlice({
    name: 'payment',
    initialState,
    reducers: {
        setProcessing: (state, action: PayloadAction<boolean>) => {
            state.processing = action.payload;
        },
        resetPaymentState: (state) => {
            state.paymentData = null;
            state.loading = false;
            state.error = null;
            state.processing = false;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch payment details
            .addCase(fetchPaymentDetails.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchPaymentDetails.fulfilled, (state, action) => {
                state.loading = false;
                state.paymentData = action.payload;
            })
            .addCase(fetchPaymentDetails.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Verify payment
            .addCase(verifyPayment.pending, (state) => {
                state.processing = true;
            })
            .addCase(verifyPayment.fulfilled, (state) => {
                state.processing = false;
            })
            .addCase(verifyPayment.rejected, (state) => {
                state.processing = false;
            });
    },
});

export const { setProcessing, resetPaymentState } = paymentSlice.actions;
export default paymentSlice.reducer;
