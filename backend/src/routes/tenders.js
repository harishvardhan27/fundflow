const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const blockchainService = require('../config/blockchain');
const db = require('../config/database');

const router = express.Router();

// Publish tender
router.post('/',
  authenticateToken,
  authorizeRole(['DEPARTMENT_HEAD']),
  [
    body('title').notEmpty().withMessage('Title is required'),
    body('description').notEmpty().withMessage('Description is required'),
    body('estimatedBudget').isNumeric().withMessage('Budget must be numeric'),
    body('biddingDeadline').isISO8601().withMessage('Valid bidding deadline required'),
    body('completionDeadline').isISO8601().withMessage('Valid completion deadline required')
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

      const { title, description, estimatedBudget, biddingDeadline, completionDeadline, documentsHash, eligibilityCriteria, minimumScore } = req.body;

      // Publish on blockchain
      const blockchainResult = await blockchainService.publishTender(
        title, description, estimatedBudget,
        Math.floor(new Date(biddingDeadline).getTime() / 1000),
        Math.floor(new Date(completionDeadline).getTime() / 1000),
        documentsHash || '', eligibilityCriteria || [], minimumScore || 70
      );

      // Store in database
      const result = await db.query(
        `INSERT INTO tenders (title, description, estimated_budget, bidding_deadline, completion_deadline, 
         department_id, documents_hash, eligibility_criteria, minimum_score, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
        [title, description, estimatedBudget, biddingDeadline, completionDeadline, 
         req.user.department, documentsHash, JSON.stringify(eligibilityCriteria), minimumScore, req.user.id]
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

// Submit bid
router.post('/:id/bids',
  authenticateToken,
  authorizeRole(['CONTRACTOR']),
  [
    param('id').isNumeric().withMessage('Invalid tender ID'),
    body('quotedAmount').isNumeric().withMessage('Quoted amount must be numeric'),
    body('proposalHash').notEmpty().withMessage('Proposal hash is required')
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

      const { quotedAmount, proposalHash } = req.body;
      const tenderId = req.params.id;

      // Submit bid on blockchain
      const blockchainResult = await blockchainService.tenderContract.submitBid(
        tenderId, quotedAmount, proposalHash
      );

      // Store in database
      await db.query(
        `INSERT INTO tender_bids (tender_id, contractor_id, quoted_amount, proposal_hash, submitted_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [tenderId, req.user.id, quotedAmount, proposalHash, req.user.id]
      );

      res.status(201).json({
        success: true,
        data: {
          transactionHash: blockchainResult.hash,
          message: 'Bid submitted successfully'
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get tender details
router.get('/:id',
  authenticateToken,
  param('id').isNumeric().withMessage('Invalid tender ID'),
  async (req, res, next) => {
    try {
      const result = await db.query(
        `SELECT t.*, u.name as created_by_name 
         FROM tenders t 
         JOIN users u ON t.created_by = u.id 
         WHERE t.id = $1`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Tender not found' }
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