const express = require('express');
const router = express.Router();
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { query } = require('../config/database');

/**
 * GET /api/analytics/dashboard
 * Comprehensive admin dashboard statistics
 */
router.get('/dashboard', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Core stats
    const statsResult = await query(`
      SELECT 
        (SELECT COUNT(*) FROM orders) as total_orders,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status != 'cancelled') as total_revenue,
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM products) as total_products,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending') as pending_orders,
        (SELECT COUNT(*) FROM orders WHERE status IN ('completed', 'delivered')) as completed_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'cancelled') as cancelled_orders,
        (SELECT COUNT(*) FROM orders WHERE created_at >= NOW() - INTERVAL '30 days') as orders_this_month,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status != 'cancelled' AND created_at >= NOW() - INTERVAL '30 days') as revenue_this_month,
        (SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '30 days') as new_users_this_month
    `);

    // Average order value
    const avgResult = await query(`
      SELECT COALESCE(AVG(total_amount), 0) as average_order_value 
      FROM orders WHERE status != 'cancelled'
    `);

    // Top selling products
    const topProducts = await query(`
      SELECT p.id, p.name, p.price, 
             COUNT(oi.id) as total_sold,
             COALESCE(SUM(oi.quantity), 0) as units_sold,
             COALESCE(SUM(oi.quantity * oi.price), 0) as total_revenue
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      GROUP BY p.id, p.name, p.price
      ORDER BY units_sold DESC
      LIMIT 10
    `);

    // Recent orders
    const recentOrders = await query(`
      SELECT o.id, o.total_amount, o.status, o.created_at,
             u.first_name, u.last_name, u.email
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 10
    `);

    // Order status distribution
    const statusDistribution = await query(`
      SELECT status, COUNT(*) as count
      FROM orders
      GROUP BY status
      ORDER BY count DESC
    `);

    const stats = statsResult.rows[0];

    res.json({
      success: true,
      dashboard: {
        overview: {
          totalOrders: parseInt(stats.total_orders),
          totalRevenue: parseFloat(stats.total_revenue),
          totalUsers: parseInt(stats.total_users),
          totalProducts: parseInt(stats.total_products),
          averageOrderValue: parseFloat(avgResult.rows[0].average_order_value),
          pendingOrders: parseInt(stats.pending_orders),
          completedOrders: parseInt(stats.completed_orders),
          cancelledOrders: parseInt(stats.cancelled_orders)
        },
        thisMonth: {
          orders: parseInt(stats.orders_this_month),
          revenue: parseFloat(stats.revenue_this_month),
          newUsers: parseInt(stats.new_users_this_month)
        },
        topProducts: topProducts.rows,
        recentOrders: recentOrders.rows,
        statusDistribution: statusDistribution.rows
      }
    });
  } catch (error) {
    console.error('Dashboard analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard analytics',
      error: error.message
    });
  }
});

/**
 * GET /api/analytics/users
 * User behavior analytics
 */
router.get('/users', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // User growth over time (last 12 months)
    const userGrowth = await query(`
      SELECT 
        DATE_TRUNC('month', created_at) as month,
        COUNT(*) as new_users
      FROM users
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', created_at)
      ORDER BY month ASC
    `);

    // User role distribution
    const roleDistribution = await query(`
      SELECT role, COUNT(*) as count
      FROM users
      GROUP BY role
    `);

    // Active users (placed order in last 30 days)
    const activeUsers = await query(`
      SELECT COUNT(DISTINCT user_id) as active_users
      FROM orders
      WHERE created_at >= NOW() - INTERVAL '30 days'
    `);

    // Returning customers (more than 1 order)
    const returningCustomers = await query(`
      SELECT COUNT(*) as returning_customers
      FROM (
        SELECT user_id, COUNT(*) as order_count
        FROM orders
        GROUP BY user_id
        HAVING COUNT(*) > 1
      ) repeat_buyers
    `);

    // Total customers who ordered
    const totalCustomers = await query(`
      SELECT COUNT(DISTINCT user_id) as total_customers FROM orders
    `);

    const totalCust = parseInt(totalCustomers.rows[0].total_customers) || 1;
    const returningRate = parseInt(returningCustomers.rows[0].returning_customers) / totalCust;

    // Top customers by spend
    const topCustomers = await query(`
      SELECT u.id, u.first_name, u.last_name, u.email,
             COUNT(o.id) as order_count,
             COALESCE(SUM(o.total_amount), 0) as total_spent
      FROM users u
      JOIN orders o ON u.id = o.user_id AND o.status != 'cancelled'
      GROUP BY u.id, u.first_name, u.last_name, u.email
      ORDER BY total_spent DESC
      LIMIT 10
    `);

    res.json({
      success: true,
      analytics: {
        userGrowth: userGrowth.rows,
        roleDistribution: roleDistribution.rows,
        activeUsersLast30Days: parseInt(activeUsers.rows[0].active_users),
        returningCustomerRate: parseFloat(returningRate.toFixed(2)),
        totalCustomers: totalCust,
        returningCustomers: parseInt(returningCustomers.rows[0].returning_customers),
        topCustomers: topCustomers.rows
      }
    });
  } catch (error) {
    console.error('User analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user analytics',
      error: error.message
    });
  }
});

/**
 * GET /api/analytics/products
 * Product performance analytics
 */
router.get('/products', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Top selling products
    const topSelling = await query(`
      SELECT p.id, p.name, p.price, p.category_id,
             COALESCE(SUM(oi.quantity), 0) as units_sold,
             COALESCE(SUM(oi.quantity * oi.price), 0) as revenue
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      GROUP BY p.id, p.name, p.price, p.category_id
      ORDER BY units_sold DESC
      LIMIT 20
    `);

    // Low stock products
    const lowStock = await query(`
      SELECT p.id, p.name, p.price, 
             COALESCE(i.quantity, 0) as stock_quantity
      FROM products p
      LEFT JOIN inventory i ON p.id::text = i.product_id::text
      WHERE COALESCE(i.quantity, 0) < 10
      ORDER BY stock_quantity ASC
      LIMIT 20
    `);

    // Revenue by category
    const categoryRevenue = await query(`
      SELECT c.name as category_name,
             COUNT(DISTINCT oi.id) as items_sold,
             COALESCE(SUM(oi.quantity * oi.price), 0) as revenue
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      GROUP BY c.id, c.name
      ORDER BY revenue DESC
    `);

    // Products with no sales
    const noSales = await query(`
      SELECT p.id, p.name, p.price, p.created_at
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      WHERE oi.id IS NULL
      ORDER BY p.created_at DESC
      LIMIT 20
    `);

    res.json({
      success: true,
      analytics: {
        topSelling: topSelling.rows,
        lowStock: lowStock.rows,
        categoryRevenue: categoryRevenue.rows,
        productsWithNoSales: noSales.rows
      }
    });
  } catch (error) {
    console.error('Product analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching product analytics',
      error: error.message
    });
  }
});

/**
 * GET /api/analytics/sales-trends
 * Sales trends over time
 */
router.get('/sales-trends', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const period = req.query.period || 'month';
    
    let interval, truncate;
    switch (period) {
      case 'week':
        interval = '3 months';
        truncate = 'week';
        break;
      case 'day':
        interval = '30 days';
        truncate = 'day';
        break;
      case 'year':
        interval = '3 years';
        truncate = 'month';
        break;
      default: // month
        interval = '12 months';
        truncate = 'month';
    }

    // Sales over time
    const salesTrends = await query(`
      SELECT 
        DATE_TRUNC($1, created_at) as period,
        COUNT(*) as order_count,
        COALESCE(SUM(total_amount), 0) as revenue,
        COALESCE(AVG(total_amount), 0) as avg_order_value
      FROM orders
      WHERE status != 'cancelled'
        AND created_at >= NOW() - $2::INTERVAL
      GROUP BY DATE_TRUNC($1, created_at)
      ORDER BY period ASC
    `, [truncate, interval]);

    // Comparison with previous period
    const currentPeriodRevenue = await query(`
      SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as orders
      FROM orders
      WHERE status != 'cancelled'
        AND created_at >= NOW() - $1::INTERVAL
    `, [interval]);

    const previousPeriodRevenue = await query(`
      SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as orders
      FROM orders
      WHERE status != 'cancelled'
        AND created_at >= NOW() - ($1::INTERVAL * 2)
        AND created_at < NOW() - $1::INTERVAL
    `, [interval]);

    const currentRev = parseFloat(currentPeriodRevenue.rows[0].revenue);
    const previousRev = parseFloat(previousPeriodRevenue.rows[0].revenue);
    const revenueGrowth = previousRev > 0 ? ((currentRev - previousRev) / previousRev * 100) : 0;

    res.json({
      success: true,
      analytics: {
        period,
        trends: salesTrends.rows.map(row => ({
          period: row.period,
          orderCount: parseInt(row.order_count),
          revenue: parseFloat(row.revenue),
          averageOrderValue: parseFloat(row.avg_order_value)
        })),
        comparison: {
          currentPeriod: {
            revenue: currentRev,
            orders: parseInt(currentPeriodRevenue.rows[0].orders)
          },
          previousPeriod: {
            revenue: previousRev,
            orders: parseInt(previousPeriodRevenue.rows[0].orders)
          },
          revenueGrowth: parseFloat(revenueGrowth.toFixed(2))
        }
      }
    });
  } catch (error) {
    console.error('Sales trends error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sales trends',
      error: error.message
    });
  }
});

/**
 * GET /api/analytics/seller/:sellerId
 * Seller-specific analytics
 */
router.get('/seller/:sellerId', authMiddleware, async (req, res) => {
  try {
    const { sellerId } = req.params;

    // Verify user is the seller or an admin
    if (req.user.userId !== sellerId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Seller overview
    const overview = await query(`
      SELECT 
        COUNT(DISTINCT o.id) as total_orders,
        COALESCE(SUM(oi.quantity * oi.price), 0) as total_revenue,
        COALESCE(AVG(oi.quantity * oi.price), 0) as avg_order_value,
        COUNT(DISTINCT p.id) as total_products
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      WHERE p.seller_id = $1
    `, [sellerId]);

    // Top products for seller
    const topProducts = await query(`
      SELECT p.id, p.name, p.price,
             COALESCE(SUM(oi.quantity), 0) as units_sold,
             COALESCE(SUM(oi.quantity * oi.price), 0) as revenue
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      WHERE p.seller_id = $1
      GROUP BY p.id, p.name, p.price
      ORDER BY units_sold DESC
      LIMIT 10
    `, [sellerId]);

    // Monthly revenue trend for seller
    const monthlyTrend = await query(`
      SELECT 
        DATE_TRUNC('month', o.created_at) as month,
        COUNT(DISTINCT o.id) as order_count,
        COALESCE(SUM(oi.quantity * oi.price), 0) as revenue
      FROM products p
      JOIN order_items oi ON p.id = oi.product_id
      JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
      WHERE p.seller_id = $1
        AND o.created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', o.created_at)
      ORDER BY month ASC
    `, [sellerId]);

    res.json({
      success: true,
      analytics: {
        overview: overview.rows[0],
        topProducts: topProducts.rows,
        monthlyTrend: monthlyTrend.rows
      }
    });
  } catch (error) {
    console.error('Seller analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching seller analytics',
      error: error.message
    });
  }
});

module.exports = router;
