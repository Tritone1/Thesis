const express = require('express');
const { body, validationResult } = require('express-validator');
const { query, getClient } = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { sendReturnNotification, sendReturnApprovedEmail } = require('../services/emailService');

const router = express.Router();

/**
 * POST /api/returns/request
 * Customer: Request a return for an order
 */
router.post('/request', authMiddleware, [
  body('orderId').isUUID().withMessage('Valid order ID is required'),
  body('reason').notEmpty().trim().escape().isLength({ min: 10, max: 500 }).withMessage('Reason must be 10-500 characters'),
  body('items').isArray({ min: 1 }).withMessage('At least one item must be selected for return'),
  body('items.*.productId').isUUID(),
  body('items.*.quantity').isInt({ min: 1 })
], async (req, res) => {
  const client = await getClient();

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { orderId, reason, items } = req.body;
    const userId = req.user.userId;

    await client.query('BEGIN');

    // Verify order exists and belongs to user
    const orderResult = await client.query(`
      SELECT o.id, o.order_number, o.status, o.total_amount, u.email, u.first_name
      FROM orders o
      JOIN users u ON o.user_id = u.id
      WHERE o.id = $1 AND o.user_id = $2 AND o.status IN ('completed', 'delivered')
    `, [orderId, userId]);

    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Order not found or not eligible for return'
      });
    }

    const order = orderResult.rows[0];

    // Check return window (30 days from order creation)
    const orderDateResult = await client.query(`
      SELECT EXTRACT(DAY FROM (NOW() - created_at)) as days_since_order
      FROM orders WHERE id = $1
    `, [orderId]);

    const daysSince = parseInt(orderDateResult.rows[0].days_since_order);
    if (daysSince > 30) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Return window has expired (30 days from order date)'
      });
    }

    // Check if return already exists
    const existingReturn = await client.query(`
      SELECT id FROM returns WHERE order_id = $1 AND status IN ('requested', 'approved', 'in_transit')
    `, [orderId]);

    if (existingReturn.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'A return request already exists for this order'
      });
    }

    // Generate RMA number
    const rmaNumber = `RMA-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

    // Create return request
    const returnResult = await client.query(`
      INSERT INTO returns (
        order_id, user_id, rma_number, reason, status, items, return_date, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'requested', $5, NOW(), NOW(), NOW())
      RETURNING *
    `, [orderId, userId, rmaNumber, reason, JSON.stringify(items)]);

    const returnRecord = returnResult.rows[0];

    // Calculate refund amount based on items
    let refundAmount = 0;
    for (const item of items) {
      const itemResult = await client.query(`
        SELECT price FROM order_items
        WHERE order_id = $1 AND product_id = $2
      `, [orderId, item.productId]);

      if (itemResult.rows.length > 0) {
        refundAmount += itemResult.rows[0].price * item.quantity;
      }
    }

    // Update return with refund amount
    await client.query(`
      UPDATE returns
      SET refund_amount = $1
      WHERE id = $2
    `, [refundAmount, returnRecord.id]);

    await client.query('COMMIT');

    // Send notification email
    try {
      await sendReturnNotification(order.email, order.first_name, rmaNumber, order.order_number, reason);
    } catch (emailError) {
      console.error('Failed to send return notification email:', emailError);
    }

    res.status(201).json({
      success: true,
      message: 'Return request submitted successfully',
      data: {
        returnId: returnRecord.id,
        rmaNumber: rmaNumber,
        status: 'requested',
        refundAmount: refundAmount,
        message: 'Your return request has been received. You will receive a return label via email shortly.'
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Return request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create return request'
    });
  } finally {
    client.release();
  }
});

/**
 * GET /api/returns
 * Customer: Get their returns
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const offset = (page - 1) * limit;
    const userId = req.user.userId;

    // Get total count
    const countResult = await query(
      'SELECT COUNT(*) as total FROM returns WHERE user_id = $1',
      [userId]
    );
    const totalItems = parseInt(countResult.rows[0].total);

    // Get returns
    const result = await query(`
      SELECT r.*, o.order_number
      FROM returns r
      JOIN orders o ON r.order_id = o.id
      WHERE r.user_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `, [userId, limit, offset]);

    res.json({
      success: true,
      data: {
        items: result.rows,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit)
        }
      }
    });
  } catch (error) {
    console.error('Returns fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch returns'
    });
  }
});

/**
 * GET /api/returns/:id
 * Customer/Admin: Get return details
 */
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    let query_text;
    let params;

    if (req.user.role === 'admin') {
      query_text = `
        SELECT r.*, o.order_number, u.email, u.first_name, u.last_name
        FROM returns r
        JOIN orders o ON r.order_id = o.id
        JOIN users u ON r.user_id = u.id
        WHERE r.id = $1
      `;
      params = [id];

      const result = await query(query_text, params);
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Return not found' });
      }

      return res.json({ success: true, data: result.rows[0] });
    } else {
      // For non-admins, fetch the return without filtering by user, then enforce ownership check
      query_text = `
        SELECT r.*, o.order_number
        FROM returns r
        JOIN orders o ON r.order_id = o.id
        WHERE r.id = $1
      `;
      params = [id];

      const result = await query(query_text, params);
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Return not found' });
      }

      const record = result.rows[0];
      if (record.user_id !== req.user.userId) {
        return res.status(403).json({ success: false, message: 'Forbidden' });
      }

      return res.json({ success: true, data: record });
    }
  } catch (error) {
    console.error('Return fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch return'
    });
  }
});

/**
 * PUT /api/returns/:id/status
 * Admin: Update return status
 */
router.put('/:id/status', authMiddleware, adminMiddleware, [
  body('status').isIn(['requested', 'approved', 'rejected', 'in_transit', 'received', 'refunded']).withMessage('Invalid status'),
  body('notes').optional().trim().escape()
], async (req, res) => {
  const client = await getClient();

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
    const { status, notes = '' } = req.body;

    await client.query('BEGIN');

    // Get return details
    const returnResult = await client.query(
      'SELECT * FROM returns WHERE id = $1',
      [id]
    );

    if (returnResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Return not found'
      });
    }

    const returnRecord = returnResult.rows[0];

    // Update return status
    const updateResult = await client.query(`
      UPDATE returns
      SET status = $1, notes = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `, [status, notes, id]);

    // If approved, generate and send return label
    if (status === 'approved' && returnRecord.status !== 'approved') {
      // Get order and user info for email
      const userResult = await client.query(`
        SELECT u.email, u.first_name, o.order_number
        FROM returns r
        JOIN users u ON r.user_id = u.id
        JOIN orders o ON r.order_id = o.id
        WHERE r.id = $1
      `, [id]);

      const user = userResult.rows[0];

      try {
        await sendReturnApprovedEmail(
          user.email,
          user.first_name,
          returnRecord.rma_number,
          user.order_number
        );
      } catch (emailError) {
        console.error('Failed to send return approved email:', emailError);
      }
    }

    // If marked as received, prepare for refund processing
    if (status === 'received' && returnRecord.status !== 'received') {
      // Update to ready for refund
      await client.query(`
        UPDATE returns
        SET status = $1
        WHERE id = $2
      `, ['refund_pending', id]);
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Return status updated successfully',
      data: updateResult.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Return status update error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update return status'
    });
  } finally {
    client.release();
  }
});

/**
 * POST /api/returns/:id/ship
 * Customer: Mark return as shipped (add tracking info)
 */
router.post('/:id/ship', authMiddleware, [
  body('trackingNumber').notEmpty().withMessage('Tracking number is required')
], async (req, res) => {
  const client = await getClient();

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: 'Validation errors', errors: errors.array() });
    }

    const { id } = req.params;
    const { trackingNumber } = req.body;
    const userId = req.user.userId;

    // Verify return exists and belongs to user
    const returnResult = await client.query('SELECT * FROM returns WHERE id = $1 AND user_id = $2', [id, userId]);
    if (returnResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Return not found' });
    }

    // Update status to in_transit and store tracking number in notes (avoid assuming tracking column exists)
    const updateResult = await client.query(`
      UPDATE returns
      SET status = $1, notes = COALESCE(notes, '') || $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `, ['in_transit', ` | tracking:${trackingNumber}`, id]);

    res.json({ success: true, data: updateResult.rows[0] });
  } catch (error) {
    console.error('Return ship error:', error);
    res.status(500).json({ success: false, message: 'Failed to update return shipment' });
  } finally {
    client.release();
  }
});

/**
 * POST /api/returns/:id/process-refund
 * Admin: Process refund for approved return
 */
router.post('/:id/process-refund', authMiddleware, adminMiddleware, [
  body('refundMethod').isIn(['original_payment', 'store_credit']).withMessage('Invalid refund method')
], async (req, res) => {
  const client = await getClient();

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
    const { refundMethod } = req.body;

    await client.query('BEGIN');

    // Get return details
    const returnResult = await client.query(
      'SELECT * FROM returns WHERE id = $1 AND status = $2',
      [id, 'refund_pending']
    );

    if (returnResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Return not found or not ready for refund'
      });
    }

    const returnRecord = returnResult.rows[0];

    // Get order info
    const orderResult = await client.query(`
      SELECT id, user_id FROM orders WHERE id = $1
    `, [returnRecord.order_id]);

    const order = orderResult.rows[0];

    // Get payment transaction for refund
    const paymentResult = await client.query(`
      SELECT transaction_id FROM payment_transactions
      WHERE order_id = $1 AND status = 'succeeded'
      LIMIT 1
    `, [order.id]);

    if (paymentResult.rows.length > 0) {
      // Process Stripe refund
      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
      const paymentIntentId = paymentResult.rows[0].transaction_id;

      try {
        const refund = await stripe.refunds.create({
          payment_intent: paymentIntentId,
          amount: Math.round(returnRecord.refund_amount * 100)
        });

        // Update payment transaction
        await client.query(`
          UPDATE payment_transactions
          SET status = 'refunded'
          WHERE transaction_id = $1
        `, [paymentIntentId]);
      } catch (stripeError) {
        console.error('Stripe refund error:', stripeError);
      }
    }

    // Update return status
    await client.query(`
      UPDATE returns
      SET status = 'refunded', refund_method = $1, updated_at = NOW()
      WHERE id = $2
    `, [refundMethod, id]);

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        returnId: id,
        refundAmount: returnRecord.refund_amount,
        refundMethod: refundMethod,
        status: 'refunded'
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Refund processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process refund'
    });
  } finally {
    client.release();
  }
});

/**
 * GET /api/returns/admin/all
 * Admin: Get all returns
 */
router.get('/admin/all', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const offset = (page - 1) * limit;
    const status = req.query.status || null;

    let whereClause = '1=1';
    let params = [];

    if (status) {
      whereClause = 'r.status = $1';
      params = [status];
    }

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) as total FROM returns r WHERE ${whereClause}`,
      params
    );
    const totalItems = parseInt(countResult.rows[0].total);

    // Get returns
    const paramCount = params.length;
    const result = await query(`
      SELECT r.*, o.order_number, u.email, u.first_name, u.last_name
      FROM returns r
      JOIN orders o ON r.order_id = o.id
      JOIN users u ON r.user_id = u.id
      WHERE ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]);

    res.json({
      success: true,
      data: {
        items: result.rows,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit)
        }
      }
    });
  } catch (error) {
    console.error('Admin returns fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch returns'
    });
  }
});

module.exports = router;
