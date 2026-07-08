const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { body, validationResult } = require('express-validator');
const { query, getClient } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Create payment intent for order
router.post('/create-payment-intent', authMiddleware, [
  body('orderId').isUUID().withMessage('Valid order ID is required')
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

    const { orderId } = req.body;

    // Get order details
    const orderResult = await query(`
      SELECT id, order_number, total_amount, currency, status, user_id
      FROM orders 
      WHERE id = $1 AND user_id = $2
    `, [orderId, req.user.userId]);

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orderResult.rows[0];

    if (order.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Order is not in pending status'
      });
    }

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(order.total_amount * 100), // Convert to cents
      currency: order.currency.toLowerCase(),
      metadata: {
        orderId: order.id,
        orderNumber: order.order_number,
        userId: req.user.userId
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Save payment transaction record
    await query(`
      INSERT INTO payment_transactions (
        order_id, transaction_id, payment_method, amount, currency, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
    `, [
      order.id, 
      paymentIntent.id, 
      'stripe', 
      order.total_amount, 
      order.currency, 
      'pending'
    ]);

    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      }
    });

  } catch (error) {
    console.error('Payment intent creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Confirm payment and update order status
router.post('/confirm', authMiddleware, [
  body('paymentIntentId').notEmpty().withMessage('Payment intent ID is required')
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

    const { paymentIntentId } = req.body;

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (!paymentIntent) {
      return res.status(404).json({
        success: false,
        message: 'Payment intent not found'
      });
    }

    const orderId = paymentIntent.metadata.orderId;

    // Verify order belongs to user
    const orderResult = await query(
      'SELECT id, status FROM orders WHERE id = $1 AND user_id = $2',
      [orderId, req.user.userId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Update payment transaction and order based on payment status
    if (paymentIntent.status === 'succeeded') {
      // Update payment transaction
      await query(`
        UPDATE payment_transactions 
        SET status = 'succeeded', gateway_response = $1, updated_at = NOW()
        WHERE transaction_id = $2
      `, [JSON.stringify(paymentIntent), paymentIntentId]);

      // Update order status
      await query(`
        UPDATE orders 
        SET payment_status = 'paid', status = 'processing', updated_at = NOW()
        WHERE id = $1
      `, [orderId]);

      res.json({
        success: true,
        message: 'Payment confirmed successfully',
        data: {
          orderId: orderId,
          paymentStatus: 'succeeded'
        }
      });

    } else if (paymentIntent.status === 'payment_failed' || paymentIntent.status === 'canceled') {
      // Update payment transaction
      await query(`
        UPDATE payment_transactions 
        SET status = 'failed', gateway_response = $1, updated_at = NOW()
        WHERE transaction_id = $2
      `, [JSON.stringify(paymentIntent), paymentIntentId]);

      // Keep order status as pending so user can retry payment
      res.status(400).json({
        success: false,
        message: 'Payment failed',
        data: {
          orderId: orderId,
          paymentStatus: 'failed'
        }
      });

    } else {
      // Payment is still processing
      res.json({
        success: true,
        message: 'Payment is being processed',
        data: {
          orderId: orderId,
          paymentStatus: paymentIntent.status
        }
      });
    }

  } catch (error) {
    console.error('Payment confirmation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Stripe webhook endpoint for handling payment events
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        const orderId = paymentIntent.metadata.orderId;

        // Update payment transaction
        await query(`
          UPDATE payment_transactions 
          SET status = 'succeeded', gateway_response = $1, updated_at = NOW()
          WHERE transaction_id = $2
        `, [JSON.stringify(paymentIntent), paymentIntent.id]);

        // Update order status
        await query(`
          UPDATE orders 
          SET payment_status = 'paid', status = 'processing', updated_at = NOW()
          WHERE id = $1
        `, [orderId]);

        console.log('Payment succeeded for order:', orderId);
        break;

      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        const failedOrderId = failedPayment.metadata.orderId;

        // Update payment transaction
        await query(`
          UPDATE payment_transactions 
          SET status = 'failed', gateway_response = $1, updated_at = NOW()
          WHERE transaction_id = $2
        `, [JSON.stringify(failedPayment), failedPayment.id]);

        console.log('Payment failed for order:', failedOrderId);
        break;

      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });

  } catch (error) {
    console.error('Webhook handling error:', error);
    res.status(500).json({ error: 'Webhook handling failed' });
  }
});

// Get payment methods (for frontend)
router.get('/methods', (req, res) => {
  res.json({
    success: true,
    data: {
      methods: [
        {
          id: 'card',
          name: 'Credit/Debit Card',
          description: 'Pay with your credit or debit card',
          icon: 'fas fa-credit-card',
          enabled: true
        },
        {
          id: 'paypal',
          name: 'PayPal',
          description: 'Pay with your PayPal account',
          icon: 'fab fa-paypal',
          enabled: false // Can be enabled when PayPal integration is added
        },
        {
          id: 'apple_pay',
          name: 'Apple Pay',
          description: 'Pay with Apple Pay',
          icon: 'fab fa-apple',
          enabled: false // Enabled automatically by Stripe when available
        },
        {
          id: 'google_pay',
          name: 'Google Pay',
          description: 'Pay with Google Pay',
          icon: 'fab fa-google',
          enabled: false // Enabled automatically by Stripe when available
        }
      ]
    }
  });
});

// Refund payment - WITH INVENTORY RESTORATION
router.post('/refund', authMiddleware, [
  body('paymentIntentId').notEmpty().withMessage('Payment intent ID is required'),
  body('amount').optional().isFloat({ min: 0.01 }).withMessage('Valid refund amount is required')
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

    const { paymentIntentId, amount } = req.body;

    await client.query('BEGIN');

    // Get order ID and verify order ownership
    const paymentResult = await client.query(`
      SELECT pt.order_id, pt.transaction_id 
      FROM payment_transactions pt
      WHERE pt.transaction_id = $1
    `, [paymentIntentId]);

    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Payment transaction not found'
      });
    }

    const orderId = paymentResult.rows[0].order_id;

    // Verify user has permission (admin or order owner)
    if (req.user.role !== 'admin') {
      const orderCheck = await client.query(`
        SELECT o.id FROM orders o WHERE o.id = $1 AND o.user_id = $2
      `, [orderId, req.user.userId]);

      if (orderCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
    }

    // Create refund in Stripe
    let refund;
    try {
      refund = await stripe.refunds.create({
        payment_intent: paymentIntentId,
        amount: amount ? Math.round(amount * 100) : undefined
      });
    } catch (stripeError) {
      await client.query('ROLLBACK');
      console.error('Stripe refund error:', stripeError);
      return res.status(400).json({
        success: false,
        message: 'Failed to process refund with payment processor'
      });
    }

    // Get order items to restore inventory
    const orderItemsResult = await client.query(`
      SELECT oi.product_id, oi.quantity, oi.price
      FROM order_items oi
      WHERE oi.order_id = $1
    `, [orderId]);

    // Restore inventory for each order item
    for (const item of orderItemsResult.rows) {
      await client.query(`
        UPDATE inventory
        SET stock_quantity = stock_quantity + $1, updated_at = NOW()
        WHERE product_id = $2
      `, [item.quantity, item.product_id]);

      // Log inventory transaction
      await client.query(`
        INSERT INTO inventory_logs (
          product_id, transaction_type, quantity, reason, order_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, NOW())
      `, [item.product_id, 'restore', item.quantity, 'refund', orderId]);
    }

    // Update payment transaction status
    await client.query(`
      UPDATE payment_transactions 
      SET status = 'refunded', gateway_response = $1, updated_at = NOW()
      WHERE transaction_id = $2
    `, [JSON.stringify(refund), paymentIntentId]);

    // Update order status
    await client.query(`
      UPDATE orders 
      SET payment_status = 'refunded', status = 'refunded', updated_at = NOW()
      WHERE id = $1
    `, [orderId]);

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Refund processed successfully and inventory restored',
      data: {
        refundId: refund.id,
        amount: refund.amount / 100,
        status: refund.status,
        itemsRestored: orderItemsResult.rows.length
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Refund processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  } finally {
    client.release();
  }
});

module.exports = router;