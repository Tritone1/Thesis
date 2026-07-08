const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');
const { 
  getUserPreferences, 
  createDefaultPreferences, 
  updatePreferences 
} = require('../services/notificationPreferencesService');

/**
 * GET /api/preferences/notifications
 * Get user's notification preferences
 */
router.get('/notifications', authMiddleware, async (req, res) => {
  try {
    const preferences = await getUserPreferences(req.user.userId);
    res.json({
      success: true,
      data: preferences
    });
  } catch (error) {
    console.error('Error fetching notification preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching preferences'
    });
  }
});

/**
 * PUT /api/preferences/notifications
 * Update user's notification preferences
 */
router.put('/notifications', authMiddleware, [
  body('email_orders').optional().isBoolean(),
  body('email_promotions').optional().isBoolean(),
  body('email_updates').optional().isBoolean(),
  body('email_newsletters').optional().isBoolean(),
  body('email_reviews').optional().isBoolean(),
  body('sms_notifications').optional().isBoolean(),
  body('two_factor_enabled').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const updated = await updatePreferences(req.user.userId, req.body);
    res.json({
      success: true,
      message: 'Preferences updated successfully',
      data: updated
    });
  } catch (error) {
    console.error('Error updating notification preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating preferences'
    });
  }
});

/**
 * POST /api/preferences/notifications/default
 * Create default preferences for user
 */
router.post('/notifications/default', authMiddleware, async (req, res) => {
  try {
    const preferences = await createDefaultPreferences(req.user.userId);
    res.json({
      success: true,
      message: 'Default preferences created',
      data: preferences
    });
  } catch (error) {
    console.error('Error creating default preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating preferences'
    });
  }
});

/**
 * GET /api/preferences/account
 * Get general account preferences
 */
router.get('/account', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      `SELECT id, email, first_name, last_name, phone, email_verified, created_at 
       FROM users WHERE id = $1`,
      [req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching account preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching account preferences'
    });
  }
});

/**
 * PUT /api/preferences/account
 * Update account preferences
 */
router.put('/account', authMiddleware, [
  body('first_name').optional().trim().isLength({ min: 1, max: 50 }),
  body('last_name').optional().trim().isLength({ min: 1, max: 50 }),
  body('phone').optional().trim().isMobilePhone(),
  body('email').optional().isEmail().normalizeEmail()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { first_name, last_name, phone, email } = req.body;
    const updates = [];
    const values = [req.user.userId];
    let paramIndex = 2;

    if (first_name) {
      updates.push(`first_name = $${paramIndex}`);
      values.push(first_name);
      paramIndex++;
    }
    if (last_name) {
      updates.push(`last_name = $${paramIndex}`);
      values.push(last_name);
      paramIndex++;
    }
    if (phone) {
      updates.push(`phone = $${paramIndex}`);
      values.push(phone);
      paramIndex++;
    }
    if (email) {
      updates.push(`email = $${paramIndex}`);
      values.push(email);
      paramIndex++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push('updated_at = NOW()');

    const result = await query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $1 RETURNING id, email, first_name, last_name, phone`,
      values
    );

    res.json({
      success: true,
      message: 'Account preferences updated',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating account preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating account preferences'
    });
  }
});

/**
 * GET /api/preferences/security
 * Get user's security settings status
 */
router.get('/security', authMiddleware, async (req, res) => {
  try {
    const {two_factor_enabled} = await getUserPreferences(req.user.userId);
    
    res.json({
      success: true,
      data: {
        two_factor_enabled: two_factor_enabled || false,
        password_last_changed: null, // Would be added in full implementation
        active_sessions: 1, // Would be counted from sessions table
        login_history: [] // Would be populated from audit_log
      }
    });
  } catch (error) {
    console.error('Error fetching security settings:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching security settings'
    });
  }
});

module.exports = router;
