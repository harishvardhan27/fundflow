import { configureStore } from '@reduxjs/toolkit';
import authSlice from './slices/authSlice';
import fundSlice from './slices/fundSlice';
import tenderSlice from './slices/tenderSlice';
import transferSlice from './slices/transferSlice';

export const store = configureStore({
  reducer: {
    auth: authSlice,
    funds: fundSlice,
    tenders: tenderSlice,
    transfers: transferSlice,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST'],
      },
    }),
});