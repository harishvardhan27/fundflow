import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const initiateTransfer = createAsyncThunk(
  'transfers/initiate',
  async (transferData, { rejectWithValue }) => {
    try {
      const response = await api.post('/transfers', transferData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const approveTransfer = createAsyncThunk(
  'transfers/approve',
  async ({ transferId, notes }, { rejectWithValue }) => {
    try {
      const response = await api.post(`/transfers/${transferId}/approve`, { notes });
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

const transferSlice = createSlice({
  name: 'transfers',
  initialState: {
    transfers: [],
    pendingApprovals: [],
    isLoading: false,
    error: null,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initiateTransfer.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(initiateTransfer.fulfilled, (state, action) => {
        state.isLoading = false;
        state.transfers.push(action.payload);
      })
      .addCase(initiateTransfer.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload?.error?.message || 'Failed to initiate transfer';
      });
  },
});

export const { clearError } = transferSlice.actions;
export default transferSlice.reducer;