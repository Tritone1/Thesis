const express = require('express');
const { query } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Seller role middleware
const sellerMiddleware = (req, res, next) => {
  if (req.user && (req.user.role === 'seller' || req.user.role === 'admin')) {
    next();
  } else {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Seller privileges required.'
    });
  }
};

// Apply auth and seller middleware to all routes
router.use(authMiddleware, sellerMiddleware);

// Get seller dashboard stats
router.get('/stats', async (req, res) => {
  try {
    const sellerId = req.user.userId;

    // Total orders for this seller's products
    const ordersResult = await query(
      `SELECT COUNT(DISTINCT o.id) as total,
              SUM(o.total_amount) as revenue,
              COUNT(CASE WHEN o.status = 'pending' THEN 1 END) as pending_count,
              COUNT(CASE WHEN o.status = 'processing' THEN 1 END) as processing_count,
              COUNT(CASE WHEN o.status = 'completed' THEN 1 END) as completed_count
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       WHERE p.seller_id = $1`,
      [sellerId]
    );

    // Total products
    const productsResult = await query(
      `SELECT COUNT(*) as total,
              COUNT(CASE WHEN in_stock = true THEN 1 END) as in_stock,
              SUM(stock_quantity) as total_stock
       FROM products
       WHERE seller_id = $1`,
      [sellerId]
    );

    // Recent orders
    const recentOrdersResult = await query(
      `SELECT DISTINCT o.id, o.user_id, o.total_amount, o.status, o.created_at, u.email, u.first_name, u.last_name
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       JOIN users u ON o.user_id = u.id
       WHERE p.seller_id = $1
       ORDER BY o.created_at DESC
       LIMIT 10`,
      [sellerId]
    );

    // Top products by sales
    const topProductsResult = await query(
      `SELECT p.id, p.name, p.price, COUNT(oi.id) as sales_count, SUM(oi.quantity) as units_sold
       FROM products p
       LEFT JOIN order_items oi ON p.id = oi.product_id
       WHERE p.seller_id = $1
       GROUP BY p.id, p.name, p.price
       ORDER BY units_sold DESC
       LIMIT 5`,
      [sellerId]
    );

    res.json({
      success: true,
      data: {
        orders: ordersResult.rows[0] || { total: 0, revenue: 0, pending_count: 0, processing_count: 0, completed_count: 0 },
        products: productsResult.rows[0] || { total: 0, in_stock: 0, total_stock: 0 },
        recentOrders: recentOrdersResult.rows,
        topProducts: topProductsResult.rows
      }
    });
  } catch (error) {
    console.error('Seller stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard stats'
    });
  }
});

// Get seller's orders
router.get('/orders', async (req, res) => {
  try {
    const sellerId = req.user.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;
    const status = req.query.status || '';

    let whereClause = 'WHERE p.seller_id = $1';
    const params = [sellerId];
    let paramCount = 2;

    if (status) {
      whereClause += ` AND o.status = $${paramCount}`;
      params.push(status);
      paramCount++;
    }

    // Get total count
    const countResult = await query(
      `SELECT COUNT(DISTINCT o.id) as total 
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       ${whereClause}`,
      params
    );

    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / limit);

    // Get orders
    const ordersResult = await query(
      `SELECT DISTINCT o.id, o.user_id, o.total_amount, o.status, o.created_at, o.updated_at,
              u.email, u.first_name, u.last_name,
              COUNT(oi.id) as item_count
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       JOIN users u ON o.user_id = u.id
       ${whereClause}
       GROUP BY o.id, o.user_id, o.total_amount, o.status, o.created_at, o.updated_at, u.email, u.first_name, u.last_name
       ORDER BY o.created_at DESC
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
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

// Get order details (seller's order only)
router.get('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user.userId;

    const orderResult = await query(
      `SELECT DISTINCT o.*, u.email, u.first_name, u.last_name, u.phone
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       JOIN users u ON o.user_id = u.id
       WHERE o.id = $1 AND p.seller_id = $2`,
      [id, sellerId]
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
       WHERE oi.order_id = $1 AND p.seller_id = $2`,
      [id, sellerId]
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

// Update order status (seller can update their orders)
router.put('/orders/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, trackingNumber } = req.body;
    const sellerId = req.user.userId;

    console.log(`\n📋 Seller order status update received`);
    console.log(`   Order ID: ${id}`);
    console.log(`   New Status: ${status}`);
    console.log(`   Seller: ${sellerId}`);

    const validStatuses = ['pending', 'processing', 'completed', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    // Verify seller owns this order
    const ownerCheck = await query(
      `SELECT o.id FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       JOIN products p ON oi.product_id = p.id
       WHERE o.id = $1 AND p.seller_id = $2
       LIMIT 1`,
      [id, sellerId]
    );

    if (ownerCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized - this is not your order'
      });
    }

    // Get order info before updating
    const orderInfo = await query(
      `SELECT order_number, billing_email FROM orders WHERE id = $1`,
      [id]
    );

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
    if (status && orderInfo.rows[0]) {
      console.log(`   ✉️ Scheduling email to ${orderInfo.rows[0].billing_email}`);
      setImmediate(() => {
        const { sendOrderStatusUpdate } = require('../services/emailService');
        sendOrderStatusUpdate(orderInfo.rows[0].billing_email, orderInfo.rows[0].order_number, status, trackingNumber)
          .catch(err => console.error('❌ Failed to send status email:', err.message));
      });
    }

    console.log(`✅ Seller order status updated successfully\n`);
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

// Get seller's products
router.get('/products', async (req, res) => {
  try {
    const sellerId = req.user.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = 12;
    const offset = (page - 1) * limit;
    // Primary attempt: filter by seller_id
    let total = 0;
    let productsResult;
    try {
      const countResult = await query(
        `SELECT COUNT(*) as total FROM products WHERE seller_id = $1`,
        [sellerId]
      );
      total = parseInt(countResult.rows[0].total);

      productsResult = await query(
              `SELECT p.*, c.name as category_name,
                (SELECT COALESCE(image_url, '') FROM product_images WHERE product_id = p.id ORDER BY (CASE WHEN is_primary THEN 0 ELSE 1 END), COALESCE(sort_order,0) LIMIT 1) as image_url,
                (SELECT COALESCE(image_url, '') FROM product_images WHERE product_id = p.id ORDER BY (CASE WHEN is_primary THEN 0 ELSE 1 END), COALESCE(sort_order,0) LIMIT 1) as primary_image,
                (SELECT COUNT(*) FROM product_images WHERE product_id = p.id) as image_count,
                COALESCE((SELECT AVG(pr2.rating) FROM product_reviews pr2 WHERE pr2.product_id = p.id AND pr2.is_approved = true), 0) as avg_rating
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         WHERE p.seller_id = $1
         ORDER BY p.created_at DESC
         LIMIT $2 OFFSET $3`,
        [sellerId, limit, offset]
      );
    } catch (err) {
      if (err && (err.code === '42703' || /seller_id/.test(err.message || ''))) {
        console.warn('Seller stats/products query failed, falling back to unfiltered product list:', err.message || err);
        // Fallback: return products without seller filter so UI still shows items until migration can run
        const countResult = await query(`SELECT COUNT(*) as total FROM products`);
        total = parseInt(countResult.rows[0].total);

        productsResult = await query(
          `SELECT p.*, c.name as category_name,
                (SELECT COALESCE(image_url, '') FROM product_images WHERE product_id = p.id ORDER BY (CASE WHEN is_primary THEN 0 ELSE 1 END), COALESCE(sort_order,0) LIMIT 1) as image_url,
                (SELECT COALESCE(image_url, '') FROM product_images WHERE product_id = p.id ORDER BY (CASE WHEN is_primary THEN 0 ELSE 1 END), COALESCE(sort_order,0) LIMIT 1) as primary_image,
                (SELECT COUNT(*) FROM product_images WHERE product_id = p.id) as image_count,
                COALESCE((SELECT AVG(pr2.rating) FROM product_reviews pr2 WHERE pr2.product_id = p.id AND pr2.is_approved = true), 0) as avg_rating
           FROM products p
           LEFT JOIN categories c ON p.category_id = c.id
           ORDER BY p.created_at DESC
           LIMIT $1 OFFSET $2`,
          [limit, offset]
        );
      } else {
        throw err;
      }
    }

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

// Create product (seller creates their own)
router.post('/products', async (req, res) => {
  try {
    const sellerId = req.user.userId;
    const {
      name, description, shortDescription, price, salePrice,
      sku, stockQuantity, categoryId, featured, weight,
      dimensionsLength, dimensionsWidth, dimensionsHeight, details
    } = req.body;

    // Create slug from name
    const slug = name.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/\s+/g, '-');

    // Check if SKU already exists for this seller
    const existingSku = await query(
      `SELECT id FROM products WHERE sku = $1 AND seller_id = $2`,
      [sku, sellerId]
    );
    if (existingSku.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'SKU already exists'
      });
    }

    // Validate details against category schema if provided
    if (categoryId && details !== undefined) {
      try {
        const specRes = await query('SELECT schema FROM category_specs WHERE category_id = $1', [categoryId]);
        if (specRes.rows.length > 0 && specRes.rows[0].schema) {
          const Ajv = require('ajv');
          const ajv = new Ajv({ allErrors: true, strict: false });
          const validate = ajv.compile(specRes.rows[0].schema);
          const valid = validate(details);
          if (!valid) {
            return res.status(400).json({ success: false, message: 'Product details validation failed', errors: validate.errors });
          }
        }
      } catch (err) {
        console.warn('Could not validate seller details against category schema:', err.message || err);
      }
    }

    const result = await query(
      `INSERT INTO products (
        name, slug, description, short_description, price, sale_price,
        sku, stock_quantity, category_id, featured, weight,
        dimensions_length, dimensions_width, dimensions_height,
        details, seller_id, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW())
      RETURNING *`,
      [
        name, slug, description, shortDescription, price, salePrice || null,
        sku, stockQuantity, categoryId || null, featured || false, weight || null,
        dimensionsLength || null, dimensionsWidth || null, dimensionsHeight || null,
        details || null,
        sellerId, 'published'
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: { product: result.rows[0] }
    });
  } catch (error) {
    console.error('Product creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update product (seller updates their own)
router.put('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user.userId;

    // Verify seller owns this product
    const ownerCheck = await query(
      `SELECT id FROM products WHERE id = $1 AND seller_id = $2`,
      [id, sellerId]
    );

    if (ownerCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized - this is not your product'
      });
    }

    const updates = [];
    const values = [];
    let paramCount = 1;

    Object.entries(req.body).forEach(([key, value]) => {
      if (value !== undefined) {
        const columnMap = {
          name: 'name',
          description: 'description',
          shortDescription: 'short_description',
          price: 'price',
          salePrice: 'sale_price',
          stockQuantity: 'stock_quantity',
          categoryId: 'category_id',
          featured: 'featured'
          ,details: 'details'
        };

        if (columnMap[key]) {
          updates.push(`${columnMap[key]} = $${paramCount}`);
          values.push(value);
          paramCount++;
        }
      }
    });

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push('updated_at = NOW()');
    values.push(id);

    const result = await query(
      `UPDATE products 
       SET ${updates.join(', ')} 
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: { product: result.rows[0] }
    });
  } catch (error) {
    console.error('Product update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete product (seller deletes their own)
router.delete('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user.userId;

    const result = await query(
      `DELETE FROM products WHERE id = $1 AND seller_id = $2 RETURNING id`,
      [id, sellerId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized - this is not your product'
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Product deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;
