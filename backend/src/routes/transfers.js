const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const blockchainService = require('../config/blockchain');
const db = require('../config/database');

const router = express.Router();

// Initiate transfer
router.post('/',
  authenticateToken,
  authorizeRole(['CENTRAL_MINISTRY', 'STATE_GOVT', 'DISTRICT']),
  [
    body('to').isEthereumAddress().withMessage('Valid recipient address required'),
    body('amount').isNumeric().withMessage('Amount must be numeric'),
    body('purpose').notEmpty().withMessage('Purpose is required'),
    body('category').notEmpty().withMessage('Category is required'),
    body('utilizationDeadline').isISO8601().withMessage('Valid utilization deadline required')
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

      const { to, amount, purpose, category, requiredApprovers, documentsHash, utilizationDeadline } = req.body;

      // Initiate transfer on blockchain
      const blockchainResult = await blockchainService.initiateTransfer(
        to, amount, purpose, category, requiredApprovers || [],
        documentsHash || '', Math.floor(new Date(utilizationDeadline).getTime() / 1000)
      );

      // Store in database
      const result = await db.query(
        `INSERT INTO fund_transfers (from_entity, to_entity, amount, purpose, category, 
         utilization_deadline, documents_hash, initiated_by, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'INITIATED') RETURNING id`,
        [req.user.id, to, amount, purpose, category, utilizationDeadline, documentsHash, req.user.id]
      );

      res.status(201).json({
        success: true,
        data: {
          id: result.rows[0].id,
          transactionHash: blockchainResult.transactionHash
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Approve transfer
router.post('/:id/approve',
  authenticateToken,
  authorizeRole(['CENTRAL_MINISTRY', 'STATE_GOVT', 'DISTRICT', 'APPROVER']),
  [
    param('id').isNumeric().withMessage('Invalid transfer ID'),
    body('notes').optional().isString().withMessage('Notes must be string')
  ],
  async (req, res, next) => {
    try {
      const { notes } = req.body;
      const transferId = req.params.id;

      // Approve on blockchain
      await blockchainService.hierarchicalFundFlow.approveTransfer(transferId, notes || '');

      // Update database
      await db.query(
        `UPDATE fund_transfers SET status = 'APPROVED', approved_at = NOW(), approved_by = $1
         WHERE id = $2`,
        [req.user.id, transferId]
      );

      res.json({
        success: true,
        message: 'Transfer approved successfully'
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get transfer details
router.get('/:id',
  authenticateToken,
  param('id').isNumeric().withMessage('Invalid transfer ID'),
  async (req, res, next) => {
    try {
      const result = await db.query(
        `SELECT ft.*, u1.name as initiated_by_name, u2.name as approved_by_name
         FROM fund_transfers ft
         LEFT JOIN users u1 ON ft.initiated_by = u1.id
         LEFT JOIN users u2 ON ft.approved_by = u2.id
         WHERE ft.id = $1`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Transfer not found' }
        });
      }

      res.json({
        success: true,
        data: result.rows[0]
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;