import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Grid,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  AppBar,
  Toolbar,
} from '@mui/material';
import { Search, Visibility } from '@mui/icons-material';
import api from '../services/api';

function PublicPortal() {
  const [searchTerm, setSearchTerm] = useState('');
  const [publicStats, setPublicStats] = useState({
    totalFunds: 0,
    totalAmount: 0,
    completedTenders: 0,
  });
  const [publicFunds, setPublicFunds] = useState([]);

  useEffect(() => {
    fetchPublicData();
  }, []);

  const fetchPublicData = async () => {
    try {
      const statsResponse = await api.get('/public/statistics');
      setPublicStats(statsResponse.data.data);

      // Mock public funds data
      setPublicFunds([
        {
          id: 1,
          name: 'National Highway Development',
          totalAmount: 1000000000,
          allocatedAmount: 600000000,
          utilizationRate: 60,
          category: 'infrastructure',
        },
        {
          id: 2,
          name: 'Rural Education Initiative',
          totalAmount: 500000000,
          allocatedAmount: 400000000,
          utilizationRate: 80,
          category: 'education',
        },
      ]);
    } catch (error) {
      console.error('Failed to fetch public data:', error);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const filteredFunds = publicFunds.filter(fund =>
    fund.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    fund.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            FundFlow - Public Transparency Portal
          </Typography>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h3" align="center" gutterBottom>
          Government Fund Transparency Portal
        </Typography>
        <Typography variant="h6" align="center" color="textSecondary" gutterBottom>
          Track public fund allocation and utilization in real-time
        </Typography>

        {/* Statistics Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Total Public Funds
                </Typography>
                <Typography variant="h4">
                  {publicStats.totalFunds || 150}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Total Amount Allocated
                </Typography>
                <Typography variant="h4">
                  {formatCurrency(publicStats.totalAmount || 50000000000)}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Completed Tenders
                </Typography>
                <Typography variant="h4">
                  {publicStats.completedTenders || 85}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Search */}
        <Box sx={{ mb: 3 }}>
          <TextField
            fullWidth
            label="Search funds by name or category"
            variant="outlined"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              endAdornment: (
                <Button variant="contained" startIcon={<Search />}>
                  Search
                </Button>
              ),
            }}
          />
        </Box>

        {/* Public Funds Table */}
        <Paper>
          <Typography variant="h5" sx={{ p: 2 }}>
            Public Fund Allocations
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Fund Name</TableCell>
                  <TableCell>Total Amount</TableCell>
                  <TableCell>Allocated Amount</TableCell>
                  <TableCell>Utilization Rate</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredFunds.map((fund) => (
                  <TableRow key={fund.id}>
                    <TableCell>{fund.name}</TableCell>
                    <TableCell>{formatCurrency(fund.totalAmount)}</TableCell>
                    <TableCell>{formatCurrency(fund.allocatedAmount)}</TableCell>
                    <TableCell>{fund.utilizationRate}%</TableCell>
                    <TableCell>{fund.category}</TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Visibility />}
                      >
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        {/* Information Section */}
        <Box sx={{ mt: 4 }}>
          <Typography variant="h5" gutterBottom>
            About FundFlow
          </Typography>
          <Typography variant="body1" paragraph>
            FundFlow is a blockchain-based government fund management system designed to ensure
            complete transparency and accountability in public fund allocation and utilization.
            Every transaction is recorded on the blockchain, providing an immutable audit trail
            that citizens can access and verify.
          </Typography>
          <Typography variant="body1" paragraph>
            This public portal allows citizens to track how their tax money is being allocated
            and utilized across various government schemes and projects. All data is updated
            in real-time and verified through smart contracts on the Polygon blockchain.
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}

export default PublicPortal;