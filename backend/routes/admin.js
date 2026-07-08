const express = require('express');
const { query } = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// Apply auth and admin middleware to all routes
router.use(authMiddleware, adminMiddleware);

// Get dashboard stats
router.get('/stats', async (req, res) => {
  try {
    // Total orders
    const ordersResult = await query(
      `SELECT COUNT(*) as total, 
              SUM(total_amount) as revenue,
              COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
              COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count,
              COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_count
       FROM orders`
    );

    // Total users
    const usersResult = await query(
      `SELECT COUNT(*) as total,
              COUNT(CASE WHEN role = 'admin' THEN 1 END) as admin_count,
              COUNT(CASE WHEN role = 'buyer' THEN 1 END) as customer_count
       FROM users`
    );

    // Product stats
    const productsResult = await query(
      `SELECT COUNT(*) as total,
              COUNT(CASE WHEN in_stock = true THEN 1 END) as in_stock,
              SUM(stock_quantity) as total_stock
       FROM products`
    );

    // Recent orders
    const recentOrdersResult = await query(
      `SELECT o.id, o.user_id, o.total_amount, o.status, o.created_at, u.email
       FROM orders o
       JOIN users u ON o.user_id = u.id
       ORDER BY o.created_at DESC
       LIMIT 10`
    );

    // Top products by sales
    const topProductsResult = await query(
      `SELECT p.id, p.name, p.price, COUNT(oi.id) as sales_count, SUM(oi.quantity) as units_sold
       FROM products p
       LEFT JOIN order_items oi ON p.id = oi.product_id
       GROUP BY p.id, p.name, p.price
       ORDER BY units_sold DESC
       LIMIT 5`
    );

    res.json({
      success: true,
      data: {
        orders: ordersResult.rows[0] || { total: 0, revenue: 0, pending_count: 0, completed_count: 0, cancelled_count: 0 },
        users: usersResult.rows[0] || { total: 0, admin_count: 0, customer_count: 0 },
        products: productsResult.rows[0] || { total: 0, in_stock: 0, total_stock: 0 },
        recentOrders: recentOrdersResult.rows,
        topProducts: topProductsResult.rows
      }
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard stats'
    });
  }
});

// Get all orders (admin view)
router.get('/orders', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;
    const status = req.query.status || '';

    let whereClause = '';
    const params = [];

    if (status) {
      whereClause = 'WHERE o.status = $1';
      params.push(status);
    }

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) as total FROM orders o ${whereClause}`,
      params
    );

    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / limit);

    // Get orders with user and items info
    const ordersResult = await query(
      `SELECT o.id, o.user_id, o.total_amount, o.status, o.created_at, o.updated_at,
              u.email, u.first_name, u.last_name,
              COUNT(oi.id) as item_count
       FROM orders o
       JOIN users u ON o.user_id = u.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       ${whereClause}
       GROUP BY o.id, o.user_id, o.total_amount, o.status, o.created_at, o.updated_at, u.email, u.first_name, u.last_name
       ORDER BY o.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    res.json({
      success: true,
      data: {
        orders: ordersResult.rows,
        pagination: { page, limit, total, totalPages }
      }
    });
  } catch (error) {
    console.error('Orders fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders'
    });
  }
});

// Get order details
router.get('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const orderResult = await query(
      `SELECT o.*, u.email, u.first_name, u.last_name, u.phone
       FROM orders o
       JOIN users u ON o.user_id = u.id
       WHERE o.id = $1`,
      [id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const itemsResult = await query(
      `SELECT oi.*, p.name as product_name, p.sku
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = $1`,
      [id]
    );

    res.json({
      success: true,
      data: {
        order: orderResult.rows[0],
        items: itemsResult.rows
      }
    });
  } catch (error) {
    console.error('Order fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order details'
    });
  }
});

// Update order status
router.put('/orders/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, trackingNumber } = req.body;

    console.log(`\n📋 Admin order status update received`);
    console.log(`   Order ID: ${id}`);
    console.log(`   New Status: ${status}`);

    const validStatuses = ['pending', 'processing', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    // Get order info before updating
    const orderInfo = await query(
      `SELECT order_number, billing_email FROM orders WHERE id = $1`,
      [id]
    );

    if (orderInfo.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Update order status and tracking number if provided
    let updateQuery = `UPDATE orders SET status = $1`;
    const updateValues = [status];
    let paramCount = 2;

    if (trackingNumber) {
      updateQuery += `, tracking_number = $${paramCount}`;
      updateValues.push(trackingNumber);
      paramCount++;
    }

    updateQuery += `, updated_at = NOW() WHERE id = $${paramCount} RETURNING *`;
    updateValues.push(id);

    const result = await query(updateQuery, updateValues);

    // AUTO-CREATE SHIPMENT when status changes to 'completed'
    if (status === 'completed') {
      try {
        // Get order created_at date for calculating estimated delivery (7 days from order date)
        const orderDateResult = await query(
          `SELECT created_at FROM orders WHERE id = $1`,
          [id]
        );

        const orderDate = new Date(orderDateResult.rows[0].created_at);
        const estimatedDeliveryDate = new Date(orderDate.getTime() + (7 * 24 * 60 * 60 * 1000)); // +7 days

        // Create shipment record automatically
        await query(
          `INSERT INTO order_shipments (order_id, tracking_number, carrier, status, shipped_date, estimated_delivery, location, notes)
           VALUES ($1, $2, $3, $4, NOW(), $5, $6, $7)`,
          [
            id,
            trackingNumber || 'PENDING',
            'Standard Shipping',
            'shipped',
            estimatedDeliveryDate,
            'In warehouse',
            'Order marked as shipped by seller'
          ]
        );
        console.log(`📦 Shipment record created automatically with estimated delivery: ${estimatedDeliveryDate.toLocaleDateString()}`);
      } catch (shipmentErr) {
        console.error('⚠️ Note: Could not create shipment record:', shipmentErr.message);
        // Don't fail the whole request if shipment creation fails
      }
    }

    // Send status update email if status changed (non-blocking)
    if (status) {
      console.log(`   ✉️ Scheduling email to ${orderInfo.rows[0].billing_email}`);
      setImmediate(() => {
        const { sendOrderStatusUpdate } = require('../services/emailService');
        sendOrderStatusUpdate(orderInfo.rows[0].billing_email, orderInfo.rows[0].order_number, status, trackingNumber)
          .catch(err => console.error('❌ Failed to send status email:', err.message));
      });
    }

    console.log(`✅ Admin order status updated successfully\n`);
    res.json({
      success: true,
      message: 'Order status updated',
      data: { order: result.rows[0] }
    });
  } catch (error) {
    console.error('Order update error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order'
    });
  }
});

// Get all products (admin view)
router.get('/products', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 12;
    const offset = (page - 1) * limit;

    const countResult = await query('SELECT COUNT(*) as total FROM products');
    const total = parseInt(countResult.rows[0].total);

    const productsResult = await query(
      `SELECT p.*, c.name as category_name,
              COUNT(pi.id) as image_count,
              COALESCE(AVG(pr.rating), 0) as avg_rating
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN product_images pi ON p.id = pi.product_id
       LEFT JOIN product_reviews pr ON p.id = pr.product_id
       GROUP BY p.id, c.name
       ORDER BY p.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({
      success: true,
      data: {
        products: productsResult.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Products fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products'
    });
  }
});

// Get all users (admin view)
router.get('/users', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    const countResult = await query('SELECT COUNT(*) as total FROM users');
    const total = parseInt(countResult.rows[0].total);

    const usersResult = await query(
      `SELECT id, email, first_name, last_name, phone, role, created_at,
              (SELECT COUNT(*) FROM orders WHERE user_id = u.id) as order_count
       FROM users u
       ORDER BY u.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({
      success: true,
      data: {
        users: usersResult.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users'
    });
  }
});

// Update user role
router.patch('/users/:id/role', async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['admin', 'customer'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role'
      });
    }

    const result = await query(
      `UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role`,
      [role, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User role updated',
      data: { user: result.rows[0] }
    });
  } catch (error) {
    console.error('User update error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user'
    });
  }
});

// Get all sellers (admin view)
router.get('/sellers', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ' AND (sp.store_name ILIKE $1 OR u.email ILIKE $1)';
      params.push(`%${search}%`);
    }

    // Get total count
    const countResult = await query(
      `SELECT COUNT(DISTINCT sp.id) as total FROM seller_profiles sp
       JOIN users u ON sp.seller_id = u.id
       ${whereClause}`,
      params
    );

    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / limit);

    // Get sellers with product and order info
    const sellersResult = await query(
      `SELECT sp.id, sp.store_name, sp.phone, sp.city, sp.country, sp.rating, sp.total_reviews, sp.total_sales, sp.is_verified, sp.created_at,
              u.id as user_id, u.email, u.first_name, u.last_name,
              COUNT(DISTINCT p.id) as product_count,
              COUNT(DISTINCT oi.id) as order_items_count
       FROM seller_profiles sp
       JOIN users u ON sp.seller_id = u.id
       LEFT JOIN products p ON sp.seller_id = p.seller_id
       LEFT JOIN order_items oi ON p.id = oi.product_id
       ${whereClause}
       GROUP BY sp.id, u.id, u.email, u.first_name, u.last_name
       ORDER BY sp.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    res.json({
      success: true,
      data: {
        sellers: sellersResult.rows,
        pagination: { page, limit, total, totalPages }
      }
    });
  } catch (error) {
    console.error('Sellers fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sellers'
    });
  }
});

module.exports = router;
