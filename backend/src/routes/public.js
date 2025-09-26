const express = require('express');
const { param, validationResult } = require('express-validator');
const db = require('../config/database');
const blockchainService = require('../config/blockchain');

const router = express.Router();

// Public fund information
router.get('/funds/:id',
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

      const result = await db.query(
        `SELECT f.name, f.purpose, f.amount, f.category, f.created_at,
                COALESCE(SUM(fa.amount), 0) as allocated_amount,
                COUNT(fa.id) as allocation_count
         FROM funds f
         LEFT JOIN fund_allocations fa ON f.id = fa.fund_id
         WHERE f.id = $1 AND f.is_public = true
         GROUP BY f.id, f.name, f.purpose, f.amount, f.category, f.created_at`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Public fund not found' }
        });
      }

      const fund = result.rows[0];
      const utilizationRate = fund.allocated_amount > 0 ? (fund.allocated_amount / fund.amount) * 100 : 0;

      res.json({
        success: true,
        data: {
          name: fund.name,
          purpose: fund.purpose,
          totalAmount: fund.amount,
          allocatedAmount: fund.allocated_amount,
          utilizationRate: utilizationRate.toFixed(2),
          allocationCount: fund.allocation_count,
          createdAt: fund.created_at
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Public tender outcomes
router.get('/tenders/:id/outcome',
  param('id').isNumeric().withMessage('Invalid tender ID'),
  async (req, res, next) => {
    try {
      const result = await db.query(
        `SELECT t.title, t.estimated_budget, t.status, t.winner_id, t.winning_amount,
                COUNT(tb.id) as total_bids, u.name as winner_name
         FROM tenders t
         LEFT JOIN tender_bids tb ON t.id = tb.tender_id
         LEFT JOIN users u ON t.winner_id = u.id
         WHERE t.id = $1 AND t.is_public = true
         GROUP BY t.id, t.title, t.estimated_budget, t.status, t.winner_id, t.winning_amount, u.name`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Public tender not found' }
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

// Public statistics
router.get('/statistics',
  async (req, res, next) => {
    try {
      const fundStats = await db.query(
        `SELECT 
           COUNT(*) as total_funds,
           SUM(amount) as total_amount,
           AVG(CASE WHEN allocated_amount > 0 THEN (allocated_amount::float / amount) * 100 ELSE 0 END) as avg_allocation_rate
         FROM funds WHERE is_public = true`
      );

      const tenderStats = await db.query(
        `SELECT 
           COUNT(*) as total_tenders,
           COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as completed_tenders,
           AVG(estimated_budget) as avg_budget
         FROM tenders WHERE is_public = true`
      );

      res.json({
        success: true,
        data: {
          funds: fundStats.rows[0],
          tenders: tenderStats.rows[0]
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;