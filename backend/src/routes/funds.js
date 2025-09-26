const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const blockchainService = require('../config/blockchain');
const db = require('../config/database');
const logger = require('../config/logger');

const router = express.Router();

// Create fund
router.post('/',
  authenticateToken,
  authorizeRole(['CENTRAL_MINISTRY', 'DEPARTMENT_HEAD']),
  [
    body('name').notEmpty().withMessage('Fund name is required'),
    body('purpose').notEmpty().withMessage('Purpose is required'),
    body('amount').isNumeric().withMessage('Amount must be numeric'),
    body('deadline').isISO8601().withMessage('Valid deadline required'),
    body('category').notEmpty().withMessage('Category is required')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', details: errors.array() }
        });
      }

      const { name, purpose, amount, deadline, category, documentsHash } = req.body;
      
      // Create fund on blockchain
      const blockchainResult = await blockchainService.createFund(
        name, purpose, amount, Math.floor(new Date(deadline).getTime() / 1000), documentsHash || ''
      );

      // Store in database
      const result = await db.query(
        `INSERT INTO funds (blockchain_id, name, purpose, amount, deadline, category, ministry_id, documents_hash, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [blockchainResult.fundId, name, purpose, amount, deadline, category, req.user.department, documentsHash, req.user.id]
      );

      logger.info(`Fund created: ${name} by ${req.user.name}`);

      res.status(201).json({
        success: true,
        data: {
          id: result.rows[0].id,
          blockchainId: blockchainResult.fundId,
          transactionHash: blockchainResult.transactionHash,
          blockNumber: blockchainResult.blockNumber
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get fund details
router.get('/:id',
  authenticateToken,
  param('id').isNumeric().withMessage('Invalid fund ID'),
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', details: errors.array() }
        });
      }

      // Get from database
      const dbResult = await db.query(
        'SELECT * FROM funds WHERE id = $1',
        [req.params.id]
      );

      if (dbResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Fund not found' }
        });
      }

      const fund = dbResult.rows[0];

      // Get blockchain data
      const blockchainData = await blockchainService.getFund(fund.blockchain_id);

      res.json({
        success: true,
        data: {
          ...fund,
          blockchain: blockchainData
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Allocate fund
router.post('/:id/allocate',
  authenticateToken,
  authorizeRole(['CENTRAL_MINISTRY', 'DEPARTMENT_HEAD']),
  [
    param('id').isNumeric().withMessage('Invalid fund ID'),
    body('recipient').isEthereumAddress().withMessage('Valid recipient address required'),
    body('amount').isNumeric().withMessage('Amount must be numeric'),
    body('purpose').notEmpty().withMessage('Purpose is required')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', details: errors.array() }
        });
      }

      const { recipient, amount, purpose } = req.body;
      const fundId = req.params.id;

      // Get fund details
      const fundResult = await db.query(
        'SELECT blockchain_id FROM funds WHERE id = $1 AND ministry_id = $2',
        [fundId, req.user.department]
      );

      if (fundResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Fund not found or unauthorized' }
        });
      }

      // Allocate on blockchain
      await blockchainService.fundRegistry.allocateFund(
        fundResult.rows[0].blockchain_id, recipient, amount, purpose
      );

      // Record allocation in database
      await db.query(
        `INSERT INTO fund_allocations (fund_id, recipient, amount, purpose, allocated_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [fundId, recipient, amount, purpose, req.user.id]
      );

      logger.info(`Fund allocated: ${amount} to ${recipient} by ${req.user.name}`);

      res.json({
        success: true,
        message: 'Fund allocated successfully'
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get fund analytics
router.get('/analytics/summary',
  authenticateToken,
  async (req, res, next) => {
    try {
      const { startDate, endDate, category } = req.query;
      
      let query = `
        SELECT 
          COUNT(*) as total_funds,
          SUM(amount) as total_amount,
          AVG(CASE WHEN allocated_amount > 0 THEN (utilized_amount::float / allocated_amount) * 100 ELSE 0 END) as avg_utilization_rate,
          category,
          COUNT(*) as count
        FROM funds 
        WHERE created_at >= COALESCE($1, '1900-01-01') 
        AND created_at <= COALESCE($2, NOW())
      `;
      
      const params = [startDate, endDate];
      
      if (category) {
        query += ' AND category = $3';
        params.push(category);
      }
      
      query += ' GROUP BY category';
      
      const result = await db.query(query, params);
      
      res.json({
        success: true,
        data: {
          summary: result.rows,
          totalFunds: result.rows.reduce((sum, row) => sum + parseInt(row.count), 0),
          totalAmount: result.rows.reduce((sum, row) => sum + parseFloat(row.total_amount || 0), 0)
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;