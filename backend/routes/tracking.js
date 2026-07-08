const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

// Middleware to check if user is admin or seller of the order
const orderAccessMiddleware = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.userId;

    // Get order details
    const orderResult = await query(
      'SELECT user_id FROM orders WHERE id = $1',
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orderResult.rows[0];

    // Check if user is the buyer or a seller of products in this order
    const userRole = await query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );

    const role = userRole.rows[0].role;

    if (role === 'admin') {
      next();
      return;
    }

    if (role === 'buyer' && order.user_id === userId) {
      next();
      return;
    }

    if (role === 'seller') {
      // Check if seller has products in this order
      const sellerCheck = await query(`
        SELECT COUNT(*) as count
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = $1 AND p.seller_id = $2
      `, [orderId, userId]);

      if (sellerCheck.rows[0].count > 0) {
        next();
        return;
      }
    }

    res.status(403).json({
      success: false,
      message: 'You do not have access to this order'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error checking access'
    });
  }
};

// Get shipment tracking for an order
router.get('/:orderId', authMiddleware, orderAccessMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await query(`
      SELECT 
        id,
        order_id,
        tracking_number,
        carrier,
        status,
        shipped_date,
        delivered_date,
        estimated_delivery,
        location,
        notes,
        created_at,
        updated_at
      FROM order_shipments
      WHERE order_id = $1
      ORDER BY created_at DESC
    `, [orderId]);

    res.status(200).json({
      success: true,
      message: 'Shipment tracking retrieved',
      data: result.rows
    });
  } catch (error) {
    console.error('Get tracking error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving tracking information'
    });
  }
});

// Get shipment by tracking number (public)
router.get('/track/:trackingNumber', async (req, res) => {
  try {
    const { trackingNumber } = req.params;
    const cleanTrackingNumber = trackingNumber.trim().toUpperCase();

    console.log(`\n🔍 Searching for tracking number: ${trackingNumber}`);
    console.log(`   Cleaned: ${cleanTrackingNumber}`);

    const result = await query(`
      SELECT 
        os.id,
        os.order_id,
        os.tracking_number,
        os.carrier,
        os.status,
        os.shipped_date,
        os.delivered_date,
        os.estimated_delivery,
        os.location,
        os.notes,
        o.order_number,
        o.total_amount,
        o.created_at
      FROM order_shipments os
      JOIN orders o ON os.order_id = o.id
      WHERE UPPER(TRIM(os.tracking_number)) = $1 OR UPPER(TRIM(os.tracking_number)) LIKE $2
    `, [cleanTrackingNumber, `%${cleanTrackingNumber}%`]);

    if (result.rows.length === 0) {
      console.log(`   ❌ No shipment found`);
      
      // Try to find by order's tracking_number field as fallback
      const orderResult = await query(`
        SELECT 
          o.id as order_id,
          o.order_number,
          o.total_amount,
          o.created_at,
          o.tracking_number,
          o.status
        FROM orders o
        WHERE UPPER(TRIM(o.tracking_number)) = $1
      `, [cleanTrackingNumber]);

      if (orderResult.rows.length > 0) {
        console.log(`   ✓ Found in orders table (shipment not yet created)`);
        return res.status(200).json({
          success: true,
          message: 'Order found (shipment not yet created)',
          data: orderResult.rows[0]
        });
      }

      return res.status(404).json({
        success: false,
        message: 'Shipment or tracking number not found'
      });
    }

    console.log(`   ✓ Found shipment: ${result.rows[0].tracking_number}`);
    res.status(200).json({
      success: true,
      message: 'Shipment found',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Track shipment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error tracking shipment'
    });
  }
});

// Get order tracking by order number (public - for tracking page)
router.get('/order-track/:orderNumber', async (req, res) => {
  try {
    const { orderNumber } = req.params;

    // Get order by order number
    const orderResult = await query(
      'SELECT id, order_number, status, total_amount, created_at FROM orders WHERE order_number = $1',
      [orderNumber]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const orderId = orderResult.rows[0].id;

    // Get shipment tracking for this order
    const trackingResult = await query(`
      SELECT 
        id,
        order_id,
        tracking_number,
        carrier,
        status,
        shipped_date,
        delivered_date,
        estimated_delivery,
        location,
        notes,
        created_at,
        updated_at
      FROM order_shipments
      WHERE order_id = $1
      ORDER BY created_at DESC
    `, [orderId]);

    res.status(200).json({
      success: true,
      message: 'Order tracking retrieved',
      data: {
        order: orderResult.rows[0],
        shipments: trackingResult.rows
      }
    });
  } catch (error) {
    console.error('Track order error:', error);
    res.status(500).json({
      success: false,
      message: 'Error tracking order'
    });
  }
});

// Create shipment (admin/seller only)
router.post('/:orderId', authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { trackingNumber, carrier, status = 'shipped', shippedDate, estimatedDelivery, notes } = req.body;
    const userId = req.user.userId;

    // Check if user is admin or seller of products in this order
    const userRole = await query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );

    const role = userRole.rows[0].role;

    if (role === 'seller') {
      const sellerCheck = await query(`
        SELECT COUNT(*) as count
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = $1 AND p.seller_id = $2
      `, [orderId, userId]);

      if (sellerCheck.rows[0].count === 0) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to create shipment for this order'
        });
      }
    } else if (role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins or sellers can create shipments'
      });
    }

    // Check if shipment already exists
    const existingCheck = await query(
      'SELECT id FROM order_shipments WHERE order_id = $1',
      [orderId]
    );

    if (existingCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Shipment already exists for this order'
      });
    }

    const result = await query(`
      INSERT INTO order_shipments 
      (order_id, tracking_number, carrier, status, shipped_date, estimated_delivery, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [orderId, trackingNumber || null, carrier || null, status, shippedDate || new Date(), estimatedDelivery || null, notes || null]);

    res.status(201).json({
      success: true,
      message: 'Shipment created',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Create shipment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating shipment'
    });
  }
});

// Update shipment status
router.put('/:shipmentId', authMiddleware, async (req, res) => {
  try {
    const { shipmentId } = req.params;
    const { status, location, notes, deliveredDate } = req.body;
    const userId = req.user.userId;

    // Get shipment and verify access
    const shipmentResult = await query(
      'SELECT order_id FROM order_shipments WHERE id = $1',
      [shipmentId]
    );

    if (shipmentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Shipment not found'
      });
    }

    const orderId = shipmentResult.rows[0].order_id;

    // Check permissions
    const userRole = await query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );

    const role = userRole.rows[0].role;

    if (role === 'seller') {
      const sellerCheck = await query(`
        SELECT COUNT(*) as count
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = $1 AND p.seller_id = $2
      `, [orderId, userId]);

      if (sellerCheck.rows[0].count === 0) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to update this shipment'
        });
      }
    } else if (role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins or sellers can update shipments'
      });
    }

    const result = await query(`
      UPDATE order_shipments
      SET 
        status = COALESCE($1, status),
        location = COALESCE($2, location),
        notes = COALESCE($3, notes),
        delivered_date = COALESCE($4, delivered_date),
        updated_at = NOW()
      WHERE id = $5
      RETURNING *
    `, [status, location, notes, deliveredDate || null, shipmentId]);

    res.status(200).json({
      success: true,
      message: 'Shipment updated',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Update shipment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating shipment'
    });
  }
});

// Public track endpoint - search by order ID, order number, or tracking number
router.get('/public/track', async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || !q.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Search query required'
      });
    }

    const searchTerm = q.trim();
    const isoSearchTerm = `%${searchTerm}%`;

    // First, try to find by order ID or order_number
    let orderResult = await query(`
      SELECT 
        o.id,
        o.order_number,
        o.status,
        o.total_amount,
        o.created_at,
        o.tracking_number
      FROM orders o
      WHERE o.id::text = $1 
        OR o.order_number = $1
        OR UPPER(TRIM(o.tracking_number)) = UPPER(TRIM($1))
      LIMIT 1
    `, [searchTerm]);

    if (orderResult.rows.length === 0) {
      // Try broader search
      orderResult = await query(`
        SELECT 
          o.id,
          o.order_number,
          o.status,
          o.total_amount,
          o.created_at,
          o.tracking_number
        FROM orders o
        WHERE o.order_number ILIKE $1
          OR o.id::text ILIKE $1
          OR UPPER(TRIM(o.tracking_number)) ILIKE UPPER(TRIM($1))
        LIMIT 1
      `, [isoSearchTerm]);
    }

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found. Please check your order number or tracking number.'
      });
    }

    const order = orderResult.rows[0];

    // Calculate estimated delivery (7 days after order creation)
    const estimatedDeliveryDate = new Date(order.created_at);
    estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + 7);

    // Get order items
    const itemsResult = await query(`
      SELECT 
        oi.id as item_id,
        oi.product_id,
        oi.quantity,
        oi.price,
        p.name as product_name,
        p.image_url
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = $1
    `, [order.id]);

    // Get shipment tracking if available
    const shipmentResult = await query(`
      SELECT 
        id,
        tracking_number,
        carrier,
        status as shipment_status,
        shipped_date,
        delivered_date,
        estimated_delivery,
        location,
        notes
      FROM order_shipments
      WHERE order_id = $1
      ORDER BY created_at DESC
      LIMIT 1
    `, [order.id]);

    const responseData = {
      id: order.id,
      order_number: order.order_number,
      status: order.status,
      total_amount: order.total_amount,
      created_at: order.created_at,
      estimated_delivery_date: estimatedDeliveryDate,
      tracking_number: order.tracking_number,
      items: itemsResult.rows,
      shipment: shipmentResult.rows.length > 0 ? shipmentResult.rows[0] : null
    };

    res.status(200).json({
      success: true,
      message: 'Order found',
      data: responseData
    });
  } catch (error) {
    console.error('Public track error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching for order'
    });
  }
});

module.exports = router;
