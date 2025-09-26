import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const publishTender = createAsyncThunk(
  'tenders/publish',
  async (tenderData, { rejectWithValue }) => {
    try {
      const response = await api.post('/tenders', tenderData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const submitBid = createAsyncThunk(
  'tenders/submitBid',
  async ({ tenderId, bidData }, { rejectWithValue }) => {
    try {
      const response = await api.post(`/tenders/${tenderId}/bids`, bidData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

const tenderSlice = createSlice({
  name: 'tenders',
  initialState: {
    tenders: [],
    selectedTender: null,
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
      .addCase(publishTender.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(publishTender.fulfilled, (state, action) => {
        state.isLoading = false;
        state.tenders.push(action.payload);
      })
      .addCase(publishTender.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload?.error?.message || 'Failed to publish tender';
      });
  },
});

export const { clearError } = tenderSlice.actions;
export default tenderSlice.reducer;