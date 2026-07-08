const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/coupons/list
 * Get all active coupons (public)
 */
router.get('/list', async (req, res) => {
  try {
    const result = await query(`
      SELECT id, code, type, amount, minimum_order_amount, expires_at, is_active
      FROM coupons
      WHERE is_active = true
      AND (expires_at IS NULL OR expires_at > NOW())
      AND used_count < COALESCE(usage_limit, 999999)
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Coupons list error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch coupons'
    });
  }
});

/**
 * POST /api/coupons/validate
 * Validate a coupon code (check if valid and applicable)
 */
router.post('/validate', [
  body('code').notEmpty().trim().escape().withMessage('Coupon code is required'),
  body('cartTotal').isFloat({ min: 0 }).withMessage('Cart total must be a valid number')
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

    const { code, cartTotal } = req.body;

    // Find coupon
    const couponResult = await query(`
      SELECT id, code, type, amount, minimum_order_amount, usage_limit, used_count, expires_at, is_active
      FROM coupons
      WHERE code = $1
    `, [code]);

    if (couponResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon code not found'
      });
    }

    const coupon = couponResult.rows[0];

    // Validate coupon
    if (!coupon.is_active) {
      return res.status(400).json({
        success: false,
        message: 'This coupon is no longer active'
      });
    }

    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'This coupon has expired'
      });
    }

    if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
      return res.status(400).json({
        success: false,
        message: 'This coupon usage limit has been reached'
      });
    }

    if (cartTotal < coupon.minimum_order_amount) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount of $${coupon.minimum_order_amount} required`
      });
    }

    // Calculate discount
    let discountAmount = 0;
    if (coupon.type === 'percentage') {
      discountAmount = (cartTotal * coupon.amount) / 100;
    } else if (coupon.type === 'fixed_amount') {
      discountAmount = coupon.amount;
    }

    // Cap discount at cart total
    discountAmount = Math.min(discountAmount, cartTotal);

    res.json({
      success: true,
      data: {
        couponId: coupon.id,
        code: coupon.code,
        type: coupon.type,
        amount: coupon.amount,
        discountAmount: parseFloat(discountAmount.toFixed(2)),
        newTotal: parseFloat((cartTotal - discountAmount).toFixed(2))
      }
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to validate coupon'
    });
  }
});

/**
 * POST /api/coupons/apply
 * Apply a coupon to cart/order
 */
router.post('/apply', authMiddleware, [
  body('code').notEmpty().trim().escape().withMessage('Coupon code is required'),
  body('cartTotal').isFloat({ min: 0 }).withMessage('Cart total must be a valid number')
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

    const { code, cartTotal } = req.body;
    const userId = req.user.userId;

    // Find coupon
    const couponResult = await query(`
      SELECT id, code, type, amount, minimum_order_amount, usage_limit, used_count, expires_at, is_active
      FROM coupons
      WHERE code = $1
    `, [code]);

    if (couponResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon code not found'
      });
    }

    const coupon = couponResult.rows[0];

    // Validate coupon
    if (!coupon.is_active) {
      return res.status(400).json({
        success: false,
        message: 'This coupon is no longer active'
      });
    }

    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'This coupon has expired'
      });
    }

    if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
      return res.status(400).json({
        success: false,
        message: 'This coupon usage limit has been reached'
      });
    }

    if (cartTotal < coupon.minimum_order_amount) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount of $${coupon.minimum_order_amount} required`
      });
    }

    // Calculate discount
    let discountAmount = 0;
    if (coupon.type === 'percentage') {
      discountAmount = (cartTotal * coupon.amount) / 100;
    } else if (coupon.type === 'fixed_amount') {
      discountAmount = coupon.amount;
    }

    // Cap discount at cart total
    discountAmount = Math.min(discountAmount, cartTotal);

    res.json({
      success: true,
      data: {
        couponId: coupon.id,
        code: coupon.code,
        type: coupon.type,
        discountAmount: parseFloat(discountAmount.toFixed(2)),
        newTotal: parseFloat((cartTotal - discountAmount).toFixed(2))
      }
    });
  } catch (error) {
    console.error('Coupon apply error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to apply coupon'
    });
  }
});

/**
 * POST /api/coupons
 * Admin: Create a new coupon
 */
router.post('/', authMiddleware, adminMiddleware, [
  body('code').notEmpty().trim().toUpperCase().withMessage('Coupon code is required'),
  body('type').isIn(['percentage', 'fixed_amount']).withMessage('Type must be percentage or fixed_amount'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('minimumOrderAmount').optional().isFloat({ min: 0 }).withMessage('Minimum order amount must be positive'),
  body('usageLimit').optional().isInt({ min: 1 }).withMessage('Usage limit must be a positive integer'),
  body('expiresAt').optional().isISO8601().withMessage('Expiry date must be a valid date')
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

    const { code, type, amount, minimumOrderAmount = 0, usageLimit = null, expiresAt = null } = req.body;

    // Check if code already exists
    const existingResult = await query(
      'SELECT id FROM coupons WHERE code = $1',
      [code]
    );

    if (existingResult.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Coupon code already exists'
      });
    }

    // Create coupon
    const result = await query(`
      INSERT INTO coupons (code, type, amount, minimum_order_amount, usage_limit, expires_at, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, true)
      RETURNING id, code, type, amount, minimum_order_amount, usage_limit, expires_at, is_active, created_at
    `, [code, type, amount, minimumOrderAmount, usageLimit, expiresAt]);

    res.status(201).json({
      success: true,
      message: 'Coupon created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Coupon creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create coupon'
    });
  }
});

/**
 * GET /api/coupons/:id
 * Admin: Get coupon details
 */
router.get('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(
      'SELECT * FROM coupons WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Coupon fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch coupon'
    });
  }
});

/**
 * GET /api/coupons
 * Admin: List all coupons
 */
router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const offset = (page - 1) * limit;

    // Get total count
    const countResult = await query('SELECT COUNT(*) as total FROM coupons');
    const totalItems = parseInt(countResult.rows[0].total);

    // Get coupons
    const result = await query(`
      SELECT * FROM coupons
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);

    res.json({
      success: true,
      data: {
        coupons: result.rows,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit)
        }
      }
    });
  } catch (error) {
    console.error('Coupons fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch coupons'
    });
  }
});

/**
 * PUT /api/coupons/:id
 * Admin: Update a coupon
 */
router.put('/:id', authMiddleware, adminMiddleware, [
  body('code').optional().trim().toUpperCase(),
  body('type').optional().isIn(['percentage', 'fixed_amount']),
  body('amount').optional().isFloat({ min: 0 }),
  body('minimumOrderAmount').optional().isFloat({ min: 0 }),
  body('usageLimit').optional().isInt({ min: 1 }),
  body('isActive').optional().isBoolean(),
  body('expiresAt').optional().isISO8601()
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

    const { id } = req.params;
    const { code, type, amount, minimumOrderAmount, usageLimit, isActive, expiresAt } = req.body;

    // Check if coupon exists
    const existingResult = await query('SELECT id FROM coupons WHERE id = $1', [id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found'
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (code !== undefined) {
      updates.push(`code = $${paramCount}`);
      values.push(code);
      paramCount++;
    }
    if (type !== undefined) {
      updates.push(`type = $${paramCount}`);
      values.push(type);
      paramCount++;
    }
    if (amount !== undefined) {
      updates.push(`amount = $${paramCount}`);
      values.push(amount);
      paramCount++;
    }
    if (minimumOrderAmount !== undefined) {
      updates.push(`minimum_order_amount = $${paramCount}`);
      values.push(minimumOrderAmount);
      paramCount++;
    }
    if (usageLimit !== undefined) {
      updates.push(`usage_limit = $${paramCount}`);
      values.push(usageLimit);
      paramCount++;
    }
    if (isActive !== undefined) {
      updates.push(`is_active = $${paramCount}`);
      values.push(isActive);
      paramCount++;
    }
    if (expiresAt !== undefined) {
      updates.push(`expires_at = $${paramCount}`);
      values.push(expiresAt);
      paramCount++;
    }

    updates.push(`updated_at = NOW()`);

    if (updates.length === 1) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    values.push(id);

    const result = await query(`
      UPDATE coupons
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `, values);

    res.json({
      success: true,
      message: 'Coupon updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Coupon update error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update coupon'
    });
  }
});

/**
 * DELETE /api/coupons/:id
 * Admin: Delete a coupon
 */
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query('DELETE FROM coupons WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found'
      });
    }

    res.json({
      success: true,
      message: 'Coupon deleted successfully'
    });
  } catch (error) {
    console.error('Coupon deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete coupon'
    });
  }
});

module.exports = router;
