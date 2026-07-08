const { query, getClient } = require('../config/database');
const { sendBackInStockEmail } = require('./emailService');

/**
 * Initialize back-in-stock subscriptions table
 */
async function initializeBackInStockSchema() {
  try {
    // Try to create the table
    await query(`
      CREATE TABLE IF NOT EXISTS back_in_stock_subscriptions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        product_id UUID REFERENCES products(id) ON DELETE CASCADE,
        email VARCHAR(100) NOT NULL,
        is_active BOOLEAN DEFAULT true,
        notification_sent BOOLEAN DEFAULT false,
        sent_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, product_id)
      );
    `);

    // Add missing columns if they don't exist
    try {
      await query(`ALTER TABLE back_in_stock_subscriptions ADD COLUMN is_active BOOLEAN DEFAULT true;`);
    } catch (e) {
      // Column already exists, ignore
    }

    try {
      await query(`ALTER TABLE back_in_stock_subscriptions ADD COLUMN notification_sent BOOLEAN DEFAULT false;`);
    } catch (e) {
      // Column already exists, ignore
    }

    try {
      await query(`ALTER TABLE back_in_stock_subscriptions ADD COLUMN sent_at TIMESTAMP WITH TIME ZONE;`);
    } catch (e) {
      // Column already exists, ignore
    }

    await query(`
      CREATE INDEX IF NOT EXISTS idx_back_in_stock_user 
      ON back_in_stock_subscriptions(user_id);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_back_in_stock_product 
      ON back_in_stock_subscriptions(product_id);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_back_in_stock_active 
      ON back_in_stock_subscriptions(is_active);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_back_in_stock_notified 
      ON back_in_stock_subscriptions(notification_sent);
    `);

    console.log('✅ Back-in-stock subscriptions table initialized');
  } catch (error) {
    console.error('❌ Failed to initialize back-in-stock schema:', error.message);
  }
}

/**
 * Subscribe user to back-in-stock notifications for a product
 */
async function subscribeToNotification(userId, productId, email) {
  try {
    const result = await query(
      `INSERT INTO back_in_stock_subscriptions (user_id, product_id, email, is_active)
       VALUES ($1, $2, $3, true)
       ON CONFLICT (user_id, product_id) 
       DO UPDATE SET is_active = true, updated_at = NOW()
       RETURNING *`,
      [userId, productId, email]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Subscribed to notifications'
    };
  } catch (error) {
    console.error('Error subscribing to notification:', error);
    throw error;
  }
}

/**
 * Unsubscribe user from back-in-stock notifications
 */
async function unsubscribeFromNotification(userId, productId) {
  try {
    await query(
      `UPDATE back_in_stock_subscriptions 
       SET is_active = false, updated_at = NOW()
       WHERE user_id = $1 AND product_id = $2`,
      [userId, productId]
    );

    return {
      success: true,
      message: 'Unsubscribed from notifications'
    };
  } catch (error) {
    console.error('Error unsubscribing:', error);
    throw error;
  }
}

/**
 * Check if user is subscribed to a product
 */
async function isSubscribed(userId, productId) {
  try {
    const result = await query(
      `SELECT id, is_active FROM back_in_stock_subscriptions 
       WHERE user_id = $1 AND product_id = $2`,
      [userId, productId]
    );

    if (result.rows.length === 0) return false;
    return result.rows[0].is_active;
  } catch (error) {
    console.error('Error checking subscription:', error);
    return false;
  }
}

/**
 * Get user's subscriptions
 */
async function getUserSubscriptions(userId) {
  try {
    const result = await query(
      `SELECT 
        s.id,
        s.product_id,
        s.is_active,
        s.notification_sent,
        p.name,
        p.price,
        p.sale_price,
        pi.image_url,
        (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) as image
       FROM back_in_stock_subscriptions s
       JOIN products p ON s.product_id = p.id
       LEFT JOIN product_images pi ON p.id = pi.product_id
       WHERE s.user_id = $1 AND s.is_active = true
       ORDER BY s.created_at DESC`,
      [userId]
    );

    return result.rows;
  } catch (error) {
    console.error('Error getting subscriptions:', error);
    return [];
  }
}

/**
 * Send notifications for products that are back in stock
 * Call this when a product is marked as in_stock
 */
async function sendBackInStockNotifications(productId) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // Get product details
    const productResult = await client.query(
      `SELECT id, name, price, sale_price FROM products WHERE id = $1`,
      [productId]
    );

    if (productResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return { success: false, message: 'Product not found' };
    }

    const product = productResult.rows[0];

    // Get all active subscriptions that haven't been notified
    const subscriptionsResult = await client.query(
      `SELECT s.id, s.email, u.first_name, u.last_name
       FROM back_in_stock_subscriptions s
       JOIN users u ON s.user_id = u.id
       WHERE s.product_id = $1 AND s.is_active = true AND s.notification_sent = false`,
      [productId]
    );

    const subscriptions = subscriptionsResult.rows;
    let sentCount = 0;

    // Send email to each subscriber
    for (const subscription of subscriptions) {
      try {
        await sendBackInStockEmail(
          subscription.email,
          subscription.first_name,
          product.name,
          productId
        );

        // Mark notification as sent
        await client.query(
          `UPDATE back_in_stock_subscriptions 
           SET notification_sent = true, sent_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [subscription.id]
        );

        sentCount++;
      } catch (emailError) {
        console.error(`Failed to send email to ${subscription.email}:`, emailError);
      }
    }

    await client.query('COMMIT');

    return {
      success: true,
      message: `Sent ${sentCount} back-in-stock notifications`,
      sentCount
    };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error sending back-in-stock notifications:', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get subscription status for a product
 */
async function getSubscriptionStatus(userId, productId) {
  try {
    const result = await query(
      `SELECT is_active, notification_sent, sent_at FROM back_in_stock_subscriptions 
       WHERE user_id = $1 AND product_id = $2`,
      [userId, productId]
    );

    if (result.rows.length === 0) {
      return {
        subscribed: false,
        notificationSent: false
      };
    }

    const sub = result.rows[0];
    return {
      subscribed: sub.is_active,
      notificationSent: sub.notification_sent,
      sentAt: sub.sent_at
    };
  } catch (error) {
    console.error('Error getting subscription status:', error);
    return null;
  }
}

/**
 * Clean up old sent notifications (older than 90 days)
 */
async function cleanupOldNotifications() {
  try {
    const result = await query(
      `DELETE FROM back_in_stock_subscriptions 
       WHERE notification_sent = true AND sent_at < NOW() - INTERVAL '90 days'`
    );

    if (result.rowCount > 0) {
      console.log(`🧹 Cleaned up ${result.rowCount} old back-in-stock notifications`);
    }
  } catch (error) {
    console.error('Error cleaning up notifications:', error);
  }
}

module.exports = {
  initializeBackInStockSchema,
  subscribeToNotification,
  unsubscribeFromNotification,
  isSubscribed,
  getUserSubscriptions,
  sendBackInStockNotifications,
  getSubscriptionStatus,
  cleanupOldNotifications
};
