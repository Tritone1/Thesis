/**
 * Inventory Management Service
 * Handles low-stock alerts and inventory monitoring
 */

const { query } = require('../config/database');
const { sendLowStockAlert } = require('./emailService');

const DEFAULT_LOW_STOCK_THRESHOLD = 10;

/**
 * Get low-stock threshold for a product
 */
async function getLowStockThreshold(productId) {
  try {
    const result = await query(
      `SELECT low_stock_threshold FROM products WHERE id = $1`,
      [productId]
    );
    
    if (result.rows.length === 0) {
      return DEFAULT_LOW_STOCK_THRESHOLD;
    }
    
    return result.rows[0].low_stock_threshold || DEFAULT_LOW_STOCK_THRESHOLD;
  } catch (error) {
    console.error('Error getting low-stock threshold:', error);
    return DEFAULT_LOW_STOCK_THRESHOLD;
  }
}

/**
 * Set low-stock threshold for a product
 */
async function setLowStockThreshold(productId, threshold) {
  try {
    await query(
      `UPDATE products SET low_stock_threshold = $1, updated_at = NOW() WHERE id = $2`,
      [threshold, productId]
    );
    return true;
  } catch (error) {
    console.error('Error setting low-stock threshold:', error);
    throw error;
  }
}

/**
 * Check if product is low in stock
 */
async function isLowStock(productId) {
  try {
    const product = await query(
      `SELECT p.stock_quantity, p.low_stock_threshold 
       FROM products p 
       WHERE p.id = $1`,
      [productId]
    );

    if (product.rows.length === 0) {
      return false;
    }

    const { stock_quantity, low_stock_threshold } = product.rows[0];
    const threshold = low_stock_threshold || DEFAULT_LOW_STOCK_THRESHOLD;

    return stock_quantity <= threshold;
  } catch (error) {
    console.error('Error checking low-stock status:', error);
    return false;
  }
}

/**
 * Get all low-stock products
 */
async function getLowStockProducts() {
  try {
    const result = await query(`
      SELECT 
        id, 
        name, 
        sku, 
        stock_quantity, 
        low_stock_threshold,
        COALESCE(low_stock_threshold, $1) as threshold
      FROM products 
      WHERE stock_quantity <= COALESCE(low_stock_threshold, $1)
      AND manage_stock = true
      ORDER BY stock_quantity ASC
    `, [DEFAULT_LOW_STOCK_THRESHOLD]);

    return result.rows;
  } catch (error) {
    console.error('Error getting low-stock products:', error);
    return [];
  }
}

/**
 * Get stock level history for a product
 */
async function getStockHistory(productId, days = 30) {
  try {
    const result = await query(`
      SELECT 
        DATE(created_at) as date,
        AVG(quantity_before) as avg_stock,
        MIN(quantity_before) as min_stock,
        MAX(quantity_before) as max_stock
      FROM inventory_history
      WHERE product_id = $1
      AND created_at >= NOW() - INTERVAL '${days} days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `, [productId]);

    return result.rows;
  } catch (error) {
    console.error('Error getting stock history:', error);
    return [];
  }
}

/**
 * Record inventory transaction
 */
async function recordInventoryTransaction(productId, quantityBefore, quantityAfter, reason, userId = null) {
  try {
    await query(`
      INSERT INTO inventory_history 
      (product_id, quantity_before, quantity_after, change_reason, user_id, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
    `, [productId, quantityBefore, quantityAfter, reason, userId]);

    // Check if now low-stock and send alert if it is
    if (await isLowStock(productId)) {
      const product = await query(
        `SELECT name, sku, stock_quantity FROM products WHERE id = $1`,
        [productId]
      );

      if (product.rows.length > 0) {
        // Get admin emails
        const admins = await query(
          `SELECT email FROM users WHERE role = 'admin'`
        );

        for (const admin of admins.rows) {
          await sendLowStockAlert(
            admin.email,
            product.rows[0].name,
            product.rows[0].sku,
            product.rows[0].stock_quantity,
            await getLowStockThreshold(productId)
          ).catch(err => console.error('Failed to send low-stock alert:', err.message));
        }
      }
    }

    return true;
  } catch (error) {
    console.error('Error recording inventory transaction:', error);
    throw error;
  }
}

/**
 * Get inventory dashboard data for admin
 */
async function getInventoryDashboard() {
  try {
    const lowStock = await getLowStockProducts();
    
    const stats = await query(`
      SELECT 
        COUNT(*) as total_products,
        COUNT(CASE WHEN stock_quantity = 0 THEN 1 END) as out_of_stock,
        COUNT(CASE WHEN stock_quantity <= COALESCE(low_stock_threshold, $1) THEN 1 END) as low_stock,
        SUM(stock_quantity) as total_stock_value
      FROM products
      WHERE manage_stock = true
    `, [DEFAULT_LOW_STOCK_THRESHOLD]);

    const recentChanges = await query(`
      SELECT 
        p.id, p.name, p.sku,
        ih.quantity_before, ih.quantity_after, ih.change_reason,
        ih.created_at, u.first_name, u.last_name
      FROM inventory_history ih
      JOIN products p ON ih.product_id = p.id
      LEFT JOIN users u ON ih.user_id = u.id
      ORDER BY ih.created_at DESC
      LIMIT 20
    `);

    return {
      stats: stats.rows[0],
      lowStockProducts: lowStock,
      recentChanges: recentChanges.rows
    };
  } catch (error) {
    console.error('Error getting inventory dashboard:', error);
    throw error;
  }
}

module.exports = {
  getLowStockThreshold,
  setLowStockThreshold,
  isLowStock,
  getLowStockProducts,
  getStockHistory,
  recordInventoryTransaction,
  getInventoryDashboard,
  DEFAULT_LOW_STOCK_THRESHOLD
};
