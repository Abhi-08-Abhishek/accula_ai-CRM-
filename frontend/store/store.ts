import { configureStore } from '@reduxjs/toolkit';
import transactionReducer from './slices/transactionSlice';
import invoiceReducer from './slices/invoiceSlice';
import companyReducer from './slices/companySlice';
import chatbotReducer from './slices/chatbotSlice';
import gstReducer from './slices/gstSlice';
import digestReducer from './slices/digestSlice';
import paymentReducer from './slices/paymentSlice';
import customerReducer from './slices/customerSlice';
import productReducer from './slices/productSlice';
import teamReducer from './slices/teamSlice';
import reportReducer from './slices/reportSlice';
import reminderReducer from './slices/reminderSlice';
import bankingReducer from './slices/bankingSlice';
import subscriptionReducer from './slices/subscriptionSlice';
import employeeReducer from './slices/employeeSlice';
import adminReducer from './slices/adminSlice';
import publicReducer from './slices/publicSlice';
import notificationReducer from './slices/notificationSlice';

export const store = configureStore({
  reducer: {
    transactions: transactionReducer,
    invoices: invoiceReducer,
    companies: companyReducer,
    chatbot: chatbotReducer,
    gst: gstReducer,
    digest: digestReducer,
    payment: paymentReducer,
    customers: customerReducer,
    products: productReducer,
    team: teamReducer,
    report: reportReducer,
    reminder: reminderReducer,
    banking: bankingReducer,
    subscription: subscriptionReducer,
    employee: employeeReducer,
    admin: adminReducer,
    public: publicReducer,
    notifications: notificationReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

