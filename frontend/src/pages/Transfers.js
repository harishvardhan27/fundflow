import React, { useState } from 'react';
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
} from '@mui/material';
import { Add, Check } from '@mui/icons-material';
import { initiateTransfer, approveTransfer } from '../store/slices/transferSlice';

function Transfers() {
  const [openTransfer, setOpenTransfer] = useState(false);
  const [openApprove, setOpenApprove] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [transferForm, setTransferForm] = useState({
    to: '',
    amount: '',
    purpose: '',
    category: '',
    utilizationDeadline: '',
    documentsHash: '',
  });
  const [approvalNotes, setApprovalNotes] = useState('');

  const dispatch = useDispatch();
  const { transfers, isLoading } = useSelector((state) => state.transfers);
  const { user } = useSelector((state) => state.auth);

  const handleTransferOpen = () => setOpenTransfer(true);
  const handleTransferClose = () => {
    setOpenTransfer(false);
    setTransferForm({
      to: '',
      amount: '',
      purpose: '',
      category: '',
      utilizationDeadline: '',
      documentsHash: '',
    });
  };

  const handleApproveOpen = (transfer) => {
    setSelectedTransfer(transfer);
    setOpenApprove(true);
  };

  const handleApproveClose = () => {
    setOpenApprove(false);
    setSelectedTransfer(null);
    setApprovalNotes('');
  };

  const handleTransferChange = (e) => {
    setTransferForm({
      ...transferForm,
      [e.target.name]: e.target.value,
    });
  };

  const handleTransferSubmit = (e) => {
    e.preventDefault();
    dispatch(initiateTransfer(transferForm)).then(() => {
      handleTransferClose();
    });
  };

  const handleApproveSubmit = (e) => {
    e.preventDefault();
    dispatch(approveTransfer({
      transferId: selectedTransfer.id,
      notes: approvalNotes,
    })).then(() => {
      handleApproveClose();
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'INITIATED': return 'default';
      case 'PENDING_APPROVAL': return 'warning';
      case 'APPROVED': return 'info';
      case 'COMPLETED': return 'success';
      case 'REJECTED': return 'error';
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

  const canInitiateTransfer = ['CENTRAL_MINISTRY', 'STATE_GOVT', 'DISTRICT'].includes(user?.role);
  const canApproveTransfer = ['CENTRAL_MINISTRY', 'STATE_GOVT', 'DISTRICT', 'APPROVER'].includes(user?.role);

  // Mock transfer data
  const mockTransfers = [
    {
      id: 1,
      from_entity: 'Central Ministry',
      to_entity: 'State Government',
      amount: 100000000,
      purpose: 'Education infrastructure development',
      category: 'education',
      status: 'PENDING_APPROVAL',
      initiated_at: '2024-01-15T10:00:00Z',
      utilization_deadline: '2024-06-30T23:59:59Z',
    },
    {
      id: 2,
      from_entity: 'State Government',
      to_entity: 'District Collector',
      amount: 50000000,
      purpose: 'Healthcare facility upgrade',
      category: 'healthcare',
      status: 'COMPLETED',
      initiated_at: '2024-01-10T10:00:00Z',
      completed_at: '2024-01-12T15:30:00Z',
    },
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Fund Transfers</Typography>
        {canInitiateTransfer && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handleTransferOpen}
          >
            Initiate Transfer
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>From</TableCell>
              <TableCell>To</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell>Purpose</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Initiated</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {mockTransfers.map((transfer) => (
              <TableRow key={transfer.id}>
                <TableCell>{transfer.from_entity}</TableCell>
                <TableCell>{transfer.to_entity}</TableCell>
                <TableCell>{formatCurrency(transfer.amount)}</TableCell>
                <TableCell>{transfer.purpose}</TableCell>
                <TableCell>{transfer.category}</TableCell>
                <TableCell>
                  <Chip
                    label={transfer.status}
                    color={getStatusColor(transfer.status)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {new Date(transfer.initiated_at).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  {canApproveTransfer && transfer.status === 'PENDING_APPROVAL' && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Check />}
                      onClick={() => handleApproveOpen(transfer)}
                    >
                      Approve
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Initiate Transfer Dialog */}
      <Dialog open={openTransfer} onClose={handleTransferClose} maxWidth="md" fullWidth>
        <DialogTitle>Initiate Fund Transfer</DialogTitle>
        <form onSubmit={handleTransferSubmit}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  name="to"
                  label="Recipient Address"
                  fullWidth
                  required
                  value={transferForm.to}
                  onChange={handleTransferChange}
                  placeholder="0x..."
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="amount"
                  label="Amount (INR)"
                  fullWidth
                  required
                  type="number"
                  value={transferForm.amount}
                  onChange={handleTransferChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="category"
                  label="Category"
                  fullWidth
                  required
                  value={transferForm.category}
                  onChange={handleTransferChange}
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
                  value={transferForm.purpose}
                  onChange={handleTransferChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="utilizationDeadline"
                  label="Utilization Deadline"
                  fullWidth
                  required
                  type="datetime-local"
                  value={transferForm.utilizationDeadline}
                  onChange={handleTransferChange}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="documentsHash"
                  label="Documents Hash (IPFS)"
                  fullWidth
                  value={transferForm.documentsHash}
                  onChange={handleTransferChange}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleTransferClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isLoading}>
              Initiate Transfer
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Approve Transfer Dialog */}
      <Dialog open={openApprove} onClose={handleApproveClose} maxWidth="sm" fullWidth>
        <DialogTitle>Approve Transfer</DialogTitle>
        <form onSubmit={handleApproveSubmit}>
          <DialogContent>
            <Typography variant="body1" gutterBottom>
              Transfer Details:
            </Typography>
            <Typography variant="body2" color="textSecondary" gutterBottom>
              Amount: {selectedTransfer && formatCurrency(selectedTransfer.amount)}
            </Typography>
            <Typography variant="body2" color="textSecondary" gutterBottom>
              Purpose: {selectedTransfer?.purpose}
            </Typography>
            <TextField
              label="Approval Notes"
              fullWidth
              multiline
              rows={3}
              value={approvalNotes}
              onChange={(e) => setApprovalNotes(e.target.value)}
              sx={{ mt: 2 }}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleApproveClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isLoading}>
              Approve Transfer
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}

export default Transfers;