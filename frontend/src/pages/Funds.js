import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  Card,
  CardContent,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';
import { Add } from '@mui/icons-material';
import { createFund, fetchFunds } from '../store/slices/fundSlice';

function Funds() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    purpose: '',
    amount: '',
    deadline: '',
    category: '',
    documentsHash: '',
  });

  const dispatch = useDispatch();
  const { funds, isLoading } = useSelector((state) => state.funds);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(fetchFunds());
  }, [dispatch]);

  const handleOpen = () => setOpen(true);
  const handleClose = () => {
    setOpen(false);
    setFormData({
      name: '',
      purpose: '',
      amount: '',
      deadline: '',
      category: '',
      documentsHash: '',
    });
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    dispatch(createFund(formData)).then(() => {
      handleClose();
      dispatch(fetchFunds());
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'CREATED': return 'default';
      case 'ACTIVE': return 'primary';
      case 'COMPLETED': return 'success';
      case 'SUSPENDED': return 'error';
      default: return 'default';
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const canCreateFund = ['CENTRAL_MINISTRY', 'DEPARTMENT_HEAD'].includes(user?.role);

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Fund Management</Typography>
        {canCreateFund && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handleOpen}
          >
            Create Fund
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Fund Name</TableCell>
              <TableCell>Purpose</TableCell>
              <TableCell>Total Amount</TableCell>
              <TableCell>Allocated</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Deadline</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {funds.map((fund) => (
              <TableRow key={fund.id}>
                <TableCell>{fund.name}</TableCell>
                <TableCell>{fund.purpose}</TableCell>
                <TableCell>{formatCurrency(fund.amount)}</TableCell>
                <TableCell>{formatCurrency(fund.allocated_amount || 0)}</TableCell>
                <TableCell>{fund.category}</TableCell>
                <TableCell>
                  <Chip
                    label={fund.status}
                    color={getStatusColor(fund.status)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {new Date(fund.deadline).toLocaleDateString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>Create New Fund</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  name="name"
                  label="Fund Name"
                  fullWidth
                  required
                  value={formData.name}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="purpose"
                  label="Purpose"
                  fullWidth
                  required
                  multiline
                  rows={3}
                  value={formData.purpose}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="amount"
                  label="Amount (INR)"
                  fullWidth
                  required
                  type="number"
                  value={formData.amount}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="category"
                  label="Category"
                  fullWidth
                  required
                  value={formData.category}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="deadline"
                  label="Deadline"
                  fullWidth
                  required
                  type="datetime-local"
                  value={formData.deadline}
                  onChange={handleChange}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="documentsHash"
                  label="Documents Hash (IPFS)"
                  fullWidth
                  value={formData.documentsHash}
                  onChange={handleChange}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isLoading}>
              Create Fund
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}

export default Funds;