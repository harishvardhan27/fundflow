const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const logger = require('../config/logger');

const router = express.Router();

// Login
router.post('/login',
  [
    body('governmentId').notEmpty().withMessage('Government ID is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('aadhaarNumber').optional().isLength({ min: 12, max: 12 }).withMessage('Invalid Aadhaar number')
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

      const { governmentId, password, aadhaarNumber } = req.body;

      // Find user
      const result = await db.query(
        'SELECT id, government_id, name, role, department, level, password_hash, is_active FROM users WHERE government_id = $1',
        [governmentId]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTHENTICATION_FAILED', message: 'Invalid credentials' }
        });
      }

      const user = result.rows[0];

      if (!user.is_active) {
        return res.status(401).json({
          success: false,
          error: { code: 'ACCOUNT_INACTIVE', message: 'Account is inactive' }
        });
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTHENTICATION_FAILED', message: 'Invalid credentials' }
        });
      }

      // Generate JWT token
      const token = jwt.sign(
        { userId: user.id, role: user.role, department: user.department },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
      );

      // Log successful login
      await db.query(
        'INSERT INTO user_sessions (user_id, login_time, ip_address) VALUES ($1, NOW(), $2)',
        [user.id, req.ip]
      );

      logger.info(`User login: ${user.name} (${user.government_id})`);

      res.json({
        success: true,
        data: {
          token,
          user: {
            id: user.id,
            name: user.name,
            role: user.role,
            department: user.department,
            level: user.level
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Register (admin only)
router.post('/register',
  [
    body('governmentId').notEmpty().withMessage('Government ID is required'),
    body('name').notEmpty().withMessage('Name is required'),
    body('role').isIn(['CENTRAL_MINISTRY', 'DEPARTMENT_HEAD', 'STATE_GOVT', 'DISTRICT', 'INSTITUTION', 'CONTRACTOR', 'AUDITOR']).withMessage('Invalid role'),
    body('department').notEmpty().withMessage('Department is required'),
    body('level').isIn(['CENTRAL', 'STATE', 'DISTRICT', 'INSTITUTION']).withMessage('Invalid level'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('aadhaarNumber').optional().isLength({ min: 12, max: 12 }).withMessage('Invalid Aadhaar number')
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

      const { governmentId, name, role, department, level, password, aadhaarNumber, email } = req.body;

      // Check if user already exists
      const existingUser = await db.query(
        'SELECT id FROM users WHERE government_id = $1',
        [governmentId]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({
          success: false,
          error: { code: 'USER_EXISTS', message: 'User already exists' }
        });
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 12);

      // Create user
      const result = await db.query(
        `INSERT INTO users (government_id, name, role, department, level, password_hash, aadhaar_number, email, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true) RETURNING id`,
        [governmentId, name, role, department, level, passwordHash, aadhaarNumber, email]
      );

      logger.info(`User registered: ${name} (${governmentId})`);

      res.status(201).json({
        success: true,
        data: {
          id: result.rows[0].id,
          message: 'User registered successfully'
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Refresh token
router.post('/refresh',
  async (req, res, next) => {
    try {
      const { token } = req.body;
      
      if (!token) {
        return res.status(401).json({
          success: false,
          error: { code: 'TOKEN_REQUIRED', message: 'Refresh token required' }
        });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Generate new token
      const newToken = jwt.sign(
        { userId: decoded.userId, role: decoded.role, department: decoded.department },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
      );

      res.json({
        success: true,
        data: { token: newToken }
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;