const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');
const {
  subscribeToNotification,
  unsubscribeFromNotification,
  isSubscribed,
  getUserSubscriptions,
  getSubscriptionStatus
} = require('../services/backInStockService');

const router = express.Router();

/**
 * POST /api/notifications/back-in-stock/subscribe
 * Subscribe to back-in-stock notifications for a product
 */
router.post('/back-in-stock/subscribe', authMiddleware, [
  body('productId').isUUID().withMessage('Valid product ID required')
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

    const { productId } = req.body;
    const userId = req.user.userId;
    const email = req.user.email;

    const result = await subscribeToNotification(userId, productId, email);

    res.json({
      success: true,
      message: 'Successfully subscribed to back-in-stock notifications',
      data: result.data
    });
  } catch (error) {
    console.error('Error subscribing to notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Error subscribing to notifications'
    });
  }
});

/**
 * POST /api/notifications/back-in-stock/unsubscribe
 * Unsubscribe from back-in-stock notifications
 */
router.post('/back-in-stock/unsubscribe', authMiddleware, [
  body('productId').isUUID().withMessage('Valid product ID required')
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

    const { productId } = req.body;
    const userId = req.user.userId;

    const result = await unsubscribeFromNotification(userId, productId);

    res.json({
      success: true,
      message: 'Successfully unsubscribed from notifications',
      data: result
    });
  } catch (error) {
    console.error('Error unsubscribing:', error);
    res.status(500).json({
      success: false,
      message: 'Error unsubscribing from notifications'
    });
  }
});

/**
 * GET /api/notifications/back-in-stock/subscriptions
 * Get user's back-in-stock subscriptions
 */
router.get('/back-in-stock/subscriptions', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const subscriptions = await getUserSubscriptions(userId);

    res.json({
      success: true,
      data: subscriptions,
      count: subscriptions.length
    });
  } catch (error) {
    console.error('Error fetching subscriptions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subscriptions'
    });
  }
});

/**
 * GET /api/notifications/back-in-stock/status/:productId
 * Check subscription status for a product
 */
router.get('/back-in-stock/status/:productId', authMiddleware, [
  param('productId').isUUID()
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

    const { productId } = req.params;
    const userId = req.user.userId;

    const status = await getSubscriptionStatus(userId, productId);

    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('Error getting subscription status:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting subscription status'
    });
  }
});

/**
 * GET /api/notifications/back-in-stock/check/:productId
 * Public endpoint to check if user is subscribed (optional auth)
 */
router.get('/back-in-stock/check/:productId', optionalAuthMiddleware, [
  param('productId').isUUID()
], async (req, res) => {
  try {
    if (!req.user?.userId) {
      return res.json({
        success: true,
        subscribed: false,
        message: 'Not authenticated'
      });
    }

    const { productId } = req.params;
    const userId = req.user.userId;

    const subscribed = await isSubscribed(userId, productId);

    res.json({
      success: true,
      subscribed
    });
  } catch (error) {
    console.error('Error checking subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking subscription'
    });
  }
});

module.exports = router;
