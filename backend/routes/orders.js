const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { query, getClient } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');
const { sendOrderConfirmation, sendOrderStatusUpdate } = require('../services/emailService');

const router = express.Router();

// Get user's orders
router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const offset = (page - 1) * limit;

    // Get total count
    const countResult = await query(
      'SELECT COUNT(*) as total FROM orders WHERE user_id = $1',
      [req.user.userId]
    );
    const totalItems = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(totalItems / limit);

    // Get orders
    const ordersResult = await query(`
      SELECT 
        id, order_number, status, currency, subtotal, tax_amount, 
        shipping_amount, discount_amount, total_amount, payment_status,
        created_at, updated_at
      FROM orders 
      WHERE user_id = $1 
      ORDER BY created_at DESC 
      LIMIT $2 OFFSET $3
    `, [req.user.userId, limit, offset]);

    // Get order items for each order
    const ordersWithItems = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await query(`
          SELECT product_name, product_sku, price, quantity, total
          FROM order_items 
          WHERE order_id = $1
        `, [order.id]);

        return {
          ...order,
          items: itemsResult.rows,
          itemCount: itemsResult.rows.length
        };
      })
    );

    res.json({
      success: true,
      data: {
        orders: ordersWithItems,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Orders fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single order details
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    // Get order details
    const orderResult = await query(`
      SELECT * FROM orders 
      WHERE id = $1 AND user_id = $2
    `, [id, req.user.userId]);

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orderResult.rows[0];

    // Get order items
    const itemsResult = await query(`
      SELECT * FROM order_items 
      WHERE order_id = $1
      ORDER BY created_at
    `, [id]);

    // Get payment transactions
    const paymentsResult = await query(`
      SELECT transaction_id, payment_method, amount, currency, status, created_at
      FROM payment_transactions 
      WHERE order_id = $1
      ORDER BY created_at DESC
    `, [id]);

    res.json({
      success: true,
      data: {
        order: {
          ...order,
          items: itemsResult.rows,
          payments: paymentsResult.rows
        }
      }
    });

  } catch (error) {
    console.error('Order fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create new order - SIMPLIFIED VERSION
router.post('/', authMiddleware, async (req, res) => {
  const client = await getClient();
  
  try {
    console.log('📦 Order creation request received');
    console.log('   User:', req.user.userId);
    console.log('   Payload:', JSON.stringify(req.body, null, 2));
    
    await client.query('BEGIN');

    const { billingAddress, paymentMethod } = req.body;

    // Validate required fields
    if (!billingAddress || !paymentMethod) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Billing address and payment method are required'
      });
    }

    console.log('✅ Validation passed');

    // Get cart items
    const cartResult = await client.query(`
      SELECT 
        ci.id as cart_item_id,
        ci.quantity,
        p.id as product_id, 
        p.name, 
        p.sku, 
        p.price
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.user_id = $1
    `, [req.user.userId]);

    console.log(`📦 Found ${cartResult.rows.length} items in cart`);

    if (cartResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Your cart is empty'
      });
    }

    const cartItems = cartResult.rows;

    // Calculate totals
    let subtotal = 0;
    const orderItems = [];
    
    for (const item of cartItems) {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;
      
      orderItems.push({
        productId: item.product_id,
        productName: item.name,
        productSku: item.sku,
        price: item.price,
        quantity: item.quantity,
        total: itemTotal
      });
    }

    console.log(`💰 Subtotal calculated: $${subtotal.toFixed(2)}`);

    const taxRate = 0.08;
    const taxAmount = subtotal * taxRate;
    const shippingAmount = subtotal > 50 ? 0 : 9.99;
    const totalAmount = subtotal + taxAmount + shippingAmount;

    console.log(`📊 Tax: $${taxAmount.toFixed(2)}, Shipping: $${shippingAmount.toFixed(2)}, Total: $${totalAmount.toFixed(2)}`);

    // Generate order number
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

    // Create order
    const orderResult = await client.query(`
      INSERT INTO orders (
        user_id, order_number, status, currency, subtotal, tax_amount,
        shipping_amount, total_amount, payment_method, payment_status,
        billing_first_name, billing_last_name, billing_email, billing_phone,
        billing_address, billing_city, billing_state, billing_postal_code, billing_country,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19,
        NOW(), NOW()
      ) RETURNING id, order_number
    `, [
      req.user.userId,
      orderNumber,
      'pending',
      'USD',
      subtotal,
      taxAmount,
      shippingAmount,
      totalAmount,
      paymentMethod,
      'pending',
      billingAddress.firstName || '',
      billingAddress.lastName || '',
      billingAddress.email || '',
      billingAddress.phone || '',
      billingAddress.address || '',
      billingAddress.city || '',
      billingAddress.state || '',
      billingAddress.postalCode || '',
      billingAddress.country || 'US'
    ]);

    const orderId = orderResult.rows[0].id;
    console.log(`✅ Order created with ID: ${orderId}`);

    // Create order items
    for (const item of orderItems) {
      await client.query(`
        INSERT INTO order_items (order_id, product_id, product_name, product_sku, price, quantity, total, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      `, [orderId, item.productId, item.productName, item.productSku, item.price, item.quantity, item.total]);
    }
    console.log(`✅ ${orderItems.length} order items created`);

    // Clear user's cart
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.userId]);
    console.log(`✅ Cart cleared`);

    await client.query('COMMIT');
    console.log(`✅ Order transaction committed`);

    // Send order confirmation email (non-blocking)
    setImmediate(() => {
      sendOrderConfirmation(billingAddress.email, orderNumber, totalAmount, orderItems, 0, null)
        .catch(err => console.error('Failed to send confirmation email:', err));
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: {
        orderId: orderId,
        orderNumber: orderNumber,
        totalAmount: totalAmount,
        items: orderItems.length
      }
    });

  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (e) {}
    
    console.error('❌ ORDER CREATION ERROR:');
    console.error('   Message:', error.message);
    console.error('   Stack:', error.stack);
    
    res.status(500).json({
      success: false,
      message: 'Failed to create order',
      error: error.message
    });
  } finally {
    client.release();
  }
});

// Update order status (for admin or payment webhook)
router.put('/:id/status', authMiddleware, [
  body('status').isIn(['pending', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded']).withMessage('Invalid status'),
  body('paymentStatus').optional().isIn(['pending', 'paid', 'failed', 'refunded']).withMessage('Invalid payment status')
], async (req, res) => {
  console.log(`\n📋 Status update request received`);
  console.log(`   Order ID: ${req.params.id}`);
  console.log(`   New Status: ${req.body.status}`);
  console.log(`   User: ${req.user.userId} (Role: ${req.user.role})`);
  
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
    const { status, paymentStatus, trackingNumber } = req.body;

    // Check if user owns the order or is admin
    const orderCheck = await query(
      'SELECT user_id FROM orders WHERE id = $1',
      [id]
    );

    if (orderCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const isOwner = orderCheck.rows[0].user_id === req.user.userId;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Update order status
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (status) {
      updates.push(`status = $${paramCount}`);
      values.push(status);
      paramCount++;
    }

    if (paymentStatus) {
      updates.push(`payment_status = $${paramCount}`);
      values.push(paymentStatus);
      paramCount++;
    }

    if (trackingNumber) {
      updates.push(`tracking_number = $${paramCount}`);
      values.push(trackingNumber);
      paramCount++;
    }

    updates.push('updated_at = NOW()');
    values.push(id);

    const result = await query(`
      SELECT order_number, billing_email FROM orders
      WHERE id = $1
    `, [id]);

    await query(`
      UPDATE orders 
      SET ${updates.join(', ')} 
      WHERE id = $${paramCount}
    `, values);

    // Send status update email if status changed (non-blocking)
    if (status) {
      console.log(`   ✉️ Scheduling email to ${result.rows[0]?.billing_email}`);
      setImmediate(() => {
        sendOrderStatusUpdate(result.rows[0].billing_email, result.rows[0].order_number, status, trackingNumber)
          .catch(err => console.error('❌ Failed to send status email:', err.message));
      });
    }

    console.log(`✅ Order status updated successfully\n`);
    res.json({
      success: true,
      message: 'Order status updated successfully'
    });

  } catch (error) {
    console.error('Order status update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;