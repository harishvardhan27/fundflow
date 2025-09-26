import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const createFund = createAsyncThunk(
  'funds/create',
  async (fundData, { rejectWithValue }) => {
    try {
      const response = await api.post('/funds', fundData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const fetchFunds = createAsyncThunk(
  'funds/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/funds');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

export const fetchFundDetails = createAsyncThunk(
  'funds/fetchDetails',
  async (fundId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/funds/${fundId}`);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response.data);
    }
  }
);

const fundSlice = createSlice({
  name: 'funds',
  initialState: {
    funds: [],
    selectedFund: null,
    isLoading: false,
    error: null,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSelectedFund: (state) => {
      state.selectedFund = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createFund.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createFund.fulfilled, (state, action) => {
        state.isLoading = false;
        state.funds.push(action.payload);
      })
      .addCase(createFund.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload?.error?.message || 'Failed to create fund';
      })
      .addCase(fetchFunds.fulfilled, (state, action) => {
        state.funds = action.payload;
      })
      .addCase(fetchFundDetails.fulfilled, (state, action) => {
        state.selectedFund = action.payload;
      });
  },
});

export const { clearError, clearSelectedFund } = fundSlice.actions;
export default fundSlice.reducer;