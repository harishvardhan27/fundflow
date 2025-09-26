const express = require('express');
const db = require('../config/database');
const blockchainService = require('../config/blockchain');

const router = express.Router();

router.get('/', async (req, res) => {
  const health = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    services: {}
  };

  try {
    // Check database
    await db.query('SELECT 1');
    health.services.database = 'OK';
  } catch (error) {
    health.services.database = 'ERROR';
    health.status = 'ERROR';
  }

  try {
    // Check blockchain connection
    const blockNumber = await blockchainService.provider.getBlockNumber();
    health.services.blockchain = 'OK';
    health.services.blockNumber = blockNumber;
  } catch (error) {
    health.services.blockchain = 'ERROR';
    health.status = 'ERROR';
  }

  const statusCode = health.status === 'OK' ? 200 : 503;
  res.status(statusCode).json(health);
});

module.exports = router;