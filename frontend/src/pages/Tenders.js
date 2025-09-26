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
import { Add, Gavel } from '@mui/icons-material';
import { publishTender, submitBid } from '../store/slices/tenderSlice';

function Tenders() {
  const [openPublish, setOpenPublish] = useState(false);
  const [openBid, setOpenBid] = useState(false);
  const [selectedTender, setSelectedTender] = useState(null);
  const [publishForm, setPublishForm] = useState({
    title: '',
    description: '',
    estimatedBudget: '',
    biddingDeadline: '',
    completionDeadline: '',
    documentsHash: '',
    minimumScore: 70,
  });
  const [bidForm, setBidForm] = useState({
    quotedAmount: '',
    proposalHash: '',
  });

  const dispatch = useDispatch();
  const { tenders, isLoading } = useSelector((state) => state.tenders);
  const { user } = useSelector((state) => state.auth);

  const handlePublishOpen = () => setOpenPublish(true);
  const handlePublishClose = () => {
    setOpenPublish(false);
    setPublishForm({
      title: '',
      description: '',
      estimatedBudget: '',
      biddingDeadline: '',
      completionDeadline: '',
      documentsHash: '',
      minimumScore: 70,
    });
  };

  const handleBidOpen = (tender) => {
    setSelectedTender(tender);
    setOpenBid(true);
  };

  const handleBidClose = () => {
    setOpenBid(false);
    setSelectedTender(null);
    setBidForm({ quotedAmount: '', proposalHash: '' });
  };

  const handlePublishChange = (e) => {
    setPublishForm({
      ...publishForm,
      [e.target.name]: e.target.value,
    });
  };

  const handleBidChange = (e) => {
    setBidForm({
      ...bidForm,
      [e.target.name]: e.target.value,
    });
  };

  const handlePublishSubmit = (e) => {
    e.preventDefault();
    dispatch(publishTender(publishForm)).then(() => {
      handlePublishClose();
    });
  };

  const handleBidSubmit = (e) => {
    e.preventDefault();
    dispatch(submitBid({
      tenderId: selectedTender.id,
      bidData: bidForm,
    })).then(() => {
      handleBidClose();
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'PUBLISHED': return 'primary';
      case 'BIDDING_CLOSED': return 'warning';
      case 'AWARDED': return 'success';
      case 'COMPLETED': return 'success';
      case 'CANCELLED': return 'error';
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

  const canPublishTender = user?.role === 'DEPARTMENT_HEAD';
  const canSubmitBid = user?.role === 'CONTRACTOR';

  // Mock tender data
  const mockTenders = [
    {
      id: 1,
      title: 'Highway Construction Project',
      description: 'Construction of 50km highway section',
      estimated_budget: 50000000,
      bidding_deadline: '2024-06-30T23:59:59Z',
      completion_deadline: '2024-12-31T23:59:59Z',
      status: 'PUBLISHED',
      created_at: '2024-01-15T10:00:00Z',
    },
    {
      id: 2,
      title: 'School Building Construction',
      description: 'Construction of new school building',
      estimated_budget: 25000000,
      bidding_deadline: '2024-07-15T23:59:59Z',
      completion_deadline: '2024-11-30T23:59:59Z',
      status: 'PUBLISHED',
      created_at: '2024-01-20T10:00:00Z',
    },
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Tender Management</Typography>
        {canPublishTender && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handlePublishOpen}
          >
            Publish Tender
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Title</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Estimated Budget</TableCell>
              <TableCell>Bidding Deadline</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {mockTenders.map((tender) => (
              <TableRow key={tender.id}>
                <TableCell>{tender.title}</TableCell>
                <TableCell>{tender.description}</TableCell>
                <TableCell>{formatCurrency(tender.estimated_budget)}</TableCell>
                <TableCell>
                  {new Date(tender.bidding_deadline).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Chip
                    label={tender.status}
                    color={getStatusColor(tender.status)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {canSubmitBid && tender.status === 'PUBLISHED' && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Gavel />}
                      onClick={() => handleBidOpen(tender)}
                    >
                      Submit Bid
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Publish Tender Dialog */}
      <Dialog open={openPublish} onClose={handlePublishClose} maxWidth="md" fullWidth>
        <DialogTitle>Publish New Tender</DialogTitle>
        <form onSubmit={handlePublishSubmit}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  name="title"
                  label="Tender Title"
                  fullWidth
                  required
                  value={publishForm.title}
                  onChange={handlePublishChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="description"
                  label="Description"
                  fullWidth
                  required
                  multiline
                  rows={3}
                  value={publishForm.description}
                  onChange={handlePublishChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="estimatedBudget"
                  label="Estimated Budget (INR)"
                  fullWidth
                  required
                  type="number"
                  value={publishForm.estimatedBudget}
                  onChange={handlePublishChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="minimumScore"
                  label="Minimum Score"
                  fullWidth
                  type="number"
                  value={publishForm.minimumScore}
                  onChange={handlePublishChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="biddingDeadline"
                  label="Bidding Deadline"
                  fullWidth
                  required
                  type="datetime-local"
                  value={publishForm.biddingDeadline}
                  onChange={handlePublishChange}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="completionDeadline"
                  label="Completion Deadline"
                  fullWidth
                  required
                  type="datetime-local"
                  value={publishForm.completionDeadline}
                  onChange={handlePublishChange}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="documentsHash"
                  label="Documents Hash (IPFS)"
                  fullWidth
                  value={publishForm.documentsHash}
                  onChange={handlePublishChange}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handlePublishClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isLoading}>
              Publish Tender
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Submit Bid Dialog */}
      <Dialog open={openBid} onClose={handleBidClose} maxWidth="sm" fullWidth>
        <DialogTitle>Submit Bid - {selectedTender?.title}</DialogTitle>
        <form onSubmit={handleBidSubmit}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField
                  name="quotedAmount"
                  label="Quoted Amount (INR)"
                  fullWidth
                  required
                  type="number"
                  value={bidForm.quotedAmount}
                  onChange={handleBidChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  name="proposalHash"
                  label="Proposal Hash (IPFS)"
                  fullWidth
                  required
                  value={bidForm.proposalHash}
                  onChange={handleBidChange}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleBidClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isLoading}>
              Submit Bid
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}

export default Tenders;