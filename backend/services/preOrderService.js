const { query } = require('../config/database');
const transporter = require('../config/email'); // Email config

/**
 * Initialize pre-order and backorder schema
 */
async function initializePreOrderSchema() {
  try {
    // Schema already exists in database/schema.sql
    console.log('✅ Pre-order and backorder schema available');
  } catch (error) {
    console.error('❌ Failed to initialize pre-order schema:', error.message);
  }
}

/**
 * Create a new pre-order for a future product
 */
async function createPreOrder(userId, productId, quantity, expectedDate, email = null, preOrderPrice = null) {
  try {
    const result = await query(
      `INSERT INTO pre_orders (user_id, product_id, email, quantity, expected_date, pre_order_price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active')
       RETURNING *`,
      [userId, productId, email, quantity, expectedDate, preOrderPrice]
    );

    return {
      success: true,
      data: result.rows[0],
      message: `Pre-order created for ${quantity} unit(s)`
    };
  } catch (error) {
    console.error('Error creating pre-order:', error);
    throw error;
  }
}

/**
 * Create back-order for out-of-stock item
 */
async function createBackOrder(orderId, productId, quantity, expectedRestockDate = null) {
  try {
    // Get current backorder count for this product to set priority position
    const countResult = await query(
      `SELECT COUNT(*) as count FROM back_orders 
       WHERE product_id = $1 AND status IN ('pending', 'notified')`,
      [productId]
    );
    
    const priorityPosition = (countResult.rows[0].count || 0) + 1;

    const result = await query(
      `INSERT INTO back_orders (order_id, product_id, quantity, expected_restock, priority_position, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING *`,
      [orderId, productId, quantity, expectedRestockDate, priorityPosition]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Back-order created. You will be notified when stock is available.'
    };
  } catch (error) {
    console.error('Error creating back-order:', error);
    throw error;
  }
}

/**
 * Get all pre-orders for a user
 */
async function getUserPreOrders(userId) {
  try {
    const result = await query(
      `SELECT po.*, p.name as product_name, pi.image_url as product_image
       FROM pre_orders po
       JOIN products p ON po.product_id = p.id
       LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
       WHERE po.user_id = $1
       ORDER BY po.created_at DESC`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching user pre-orders:', error);
    throw error;
  }
}

/**
 * Get all back-orders for a user (via their orders)
 */
async function getUserBackOrders(userId) {
  try {
    const result = await query(
      `SELECT bo.*, p.name as product_name, pi.image_url as product_image, o.order_number
       FROM back_orders bo
       JOIN products p ON bo.product_id = p.id
       LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
       JOIN orders o ON bo.order_id = o.id
       WHERE o.user_id = $1
       ORDER BY bo.priority_position ASC`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching user back-orders:', error);
    throw error;
  }
}

/**
 * Cancel a pre-order
 */
async function cancelPreOrder(preOrderId, reason = null) {
  try {
    const result = await query(
      `UPDATE pre_orders 
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [preOrderId]
    );

    if (result.rows.length === 0) {
      return {
        success: false,
        message: 'Pre-order not found'
      };
    }

    return {
      success: true,
      data: result.rows[0],
      message: 'Pre-order cancelled'
    };
  } catch (error) {
    console.error('Error cancelling pre-order:', error);
    throw error;
  }
}

/**
 * Notify customers about product availability (for pre-orders and back-orders)
 */
async function notifyAboutAvailability(productId) {
  try {
    // Get all active pre-orders for this product
    const preOrders = await query(
      `SELECT id, user_id, email, quantity FROM pre_orders 
       WHERE product_id = $1 AND status = 'active'`,
      [productId]
    );

    // Notify each pre-order customer
    for (const preOrder of preOrders.rows) {
      try {
        // Mark as notified
        await query(
          `UPDATE pre_orders 
           SET status = 'notified', notified_at = NOW()
           WHERE id = $1`,
          [preOrder.id]
        );

        // Send email notification
        if (preOrder.email || preOrder.user_id) {
          const userEmail = preOrder.email || (await getUserEmail(preOrder.user_id));
          await sendPreOrderNotification(userEmail, productId, preOrder.quantity);
        }

        // Log notification
        await query(
          `INSERT INTO pre_order_notifications (pre_order_id, notification_type, sent_to_email, status)
           VALUES ($1, 'product_available', $2, 'sent')`,
          [preOrder.id, preOrder.email]
        );
      } catch (err) {
        console.error('Failed to notify pre-order:', err);
      }
    }

    // Get all back-orders for this product and update priority
    const backOrders = await query(
      `SELECT id, order_id, quantity FROM back_orders 
       WHERE product_id = $1 AND status IN ('pending', 'notified')
       ORDER BY priority_position ASC`,
      [productId]
    );

    // Notify back-order customers
    for (const backOrder of backOrders.rows) {
      try {
        // Mark as notified
        await query(
          `UPDATE back_orders 
           SET status = 'notified', notified_at = NOW()
           WHERE id = $1`,
          [backOrder.id]
        );

        // Get order details for email
        const orderResult = await query(
          `SELECT u.email FROM orders o 
           JOIN users u ON o.user_id = u.id 
           WHERE o.id = $1`,
          [backOrder.order_id]
        );

        if (orderResult.rows.length > 0) {
          await sendBackOrderNotification(orderResult.rows[0].email, productId, backOrder.quantity);
        }

        // Log notification
        await query(
          `INSERT INTO pre_order_notifications (back_order_id, notification_type, status)
           VALUES ($1, 'stock_available', 'sent')`,
          [backOrder.id]
        );
      } catch (err) {
        console.error('Failed to notify back-order:', err);
      }
    }

    return {
      success: true,
      preOrdersNotified: preOrders.rows.length,
      backOrdersNotified: backOrders.rows.length,
      message: 'Notifications sent'
    };
  } catch (error) {
    console.error('Error notifying about availability:', error);
    throw error;
  }
}

/**
 * Fulfill a pre-order (mark as completed)
 */
async function fulfillPreOrder(preOrderId) {
  try {
    const result = await query(
      `UPDATE pre_orders 
       SET status = 'fulfilled', fulfilled_at = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [preOrderId]
    );

    if (result.rows.length === 0) {
      return {
        success: false,
        message: 'Pre-order not found'
      };
    }

    return {
      success: true,
      data: result.rows[0],
      message: 'Pre-order fulfilled'
    };
  } catch (error) {
    console.error('Error fulfilling pre-order:', error);
    throw error;
  }
}

/**
 * Fulfill a back-order (mark as restocked/fulfilled)
 */
async function fulfillBackOrder(backOrderId, fulfillmentOrderId = null) {
  try {
    const result = await query(
      `UPDATE back_orders 
       SET status = 'restocked', fulfilled_at = NOW(), fulfillment_order_id = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [backOrderId, fulfillmentOrderId]
    );

    if (result.rows.length === 0) {
      return {
        success: false,
        message: 'Back-order not found'
      };
    }

    // Re-queue remaining back-orders (update priority positions)
    await query(
      `UPDATE back_orders 
       SET priority_position = priority_position - 1
       WHERE product_id = $1 AND status IN ('pending', 'notified') AND priority_position > 
       (SELECT priority_position FROM back_orders WHERE id = $2 LIMIT 1)`,
      [result.rows[0].product_id, backOrderId]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Back-order fulfilled'
    };
  } catch (error) {
    console.error('Error fulfilling back-order:', error);
    throw error;
  }
}

/**
 * Get pre-order statistics for admin
 */
async function getPreOrderStats() {
  try {
    const result = await query(
      `SELECT 
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_pre_orders,
        COUNT(CASE WHEN status = 'notified' THEN 1 END) as notified_pre_orders,
        COUNT(CASE WHEN status = 'fulfilled' THEN 1 END) as fulfilled_pre_orders,
        SUM(CASE WHEN status = 'active' THEN quantity ELSE 0 END) as total_pending_quantity
       FROM pre_orders`
    );

    const backOrderStats = await query(
      `SELECT 
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_back_orders,
        COUNT(CASE WHEN status = 'notified' THEN 1 END) as notified_back_orders,
        COUNT(CASE WHEN status = 'restocked' THEN 1 END) as fulfilled_back_orders,
        SUM(CASE WHEN status IN ('pending', 'notified') THEN quantity ELSE 0 END) as total_awaiting_stock
       FROM back_orders`
    );

    return {
      preOrders: result.rows[0],
      backOrders: backOrderStats.rows[0]
    };
  } catch (error) {
    console.error('Error getting pre-order stats:', error);
    throw error;
  }
}

/**
 * Helper: Get user email
 */
async function getUserEmail(userId) {
  try {
    const result = await query(
      `SELECT email FROM users WHERE id = $1`,
      [userId]
    );
    return result.rows[0]?.email || null;
  } catch (error) {
    console.error('Error getting user email:', error);
    return null;
  }
}

/**
 * Helper: Send pre-order notification email
 */
async function sendPreOrderNotification(email, productId, quantity) {
  try {
    if (!transporter) {
      console.warn('Email service not configured');
      return;
    }

    // Get product name
    const result = await query(
      `SELECT name FROM products WHERE id = $1`,
      [productId]
    );

    const productName = result.rows[0]?.name || 'Your pre-ordered product';

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@ecommerce.com',
      to: email,
      subject: `${productName} is now available!`,
      html: `
        <h2>${productName} is in stock!</h2>
        <p>Your pre-order for ${quantity} unit(s) is now available for purchase or automatic fulfillment.</p>
        <p><a href="${process.env.FRONTEND_URL}/orders">View your pre-orders</a></p>
      `
    });

    console.log(`✅ Pre-order notification sent to ${email}`);
  } catch (error) {
    console.error('Error sending pre-order notification:', error);
  }
}

/**
 * Helper: Send back-order notification email
 */
async function sendBackOrderNotification(email, productId, quantity) {
  try {
    if (!transporter) {
      console.warn('Email service not configured');
      return;
    }

    // Get product name
    const result = await query(
      `SELECT name FROM products WHERE id = $1`,
      [productId]
    );

    const productName = result.rows[0]?.name || 'Your back-ordered product';

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@ecommerce.com',
      to: email,
      subject: `${productName} is back in stock!`,
      html: `
        <h2>${productName} is back in stock!</h2>
        <p>The ${quantity} unit(s) from your back-order are now available for processing.</p>
        <p><a href="${process.env.FRONTEND_URL}/orders">View your orders</a></p>
      `
    });

    console.log(`✅ Back-order notification sent to ${email}`);
  } catch (error) {
    console.error('Error sending back-order notification:', error);
  }
}

module.exports = {
  initializePreOrderSchema,
  createPreOrder,
  createBackOrder,
  getUserPreOrders,
  getUserBackOrders,
  cancelPreOrder,
  notifyAboutAvailability,
  fulfillPreOrder,
  fulfillBackOrder,
  getPreOrderStats
};
