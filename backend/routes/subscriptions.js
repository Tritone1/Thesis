const express = require('express');
const router = express.Router();
const {
  getSubscriptionPlans,
  getSubscriptionPlanById,
  createSubscription,
  getUserActiveSubscription,
  getUserSubscriptions,
  changeSubscriptionPlan,
  cancelSubscription,
  pauseSubscription,
  getSubscriptionBillingHistory,
  getSubscriptionStats,
  processSubscriptionBillings,
  processSingleSubscriptionBilling
} = require('../services/subscriptionService');
const { authMiddleware: verify, adminMiddleware: isAdmin } = require('../middleware/auth');

/**
 * GET /api/subscriptions/plans
 * Get all available subscription plans
 */
router.get('/plans', async (req, res) => {
  try {
    const plans = await getSubscriptionPlans(true);
    
    res.json({
      success: true,
      data: plans,
      message: 'Subscription plans retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching subscription plans:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subscription plans',
      error: error.message
    });
  }
});

/**
 * GET /api/subscriptions/plans/:id
 * Get specific subscription plan
 */
router.get('/plans/:id', async (req, res) => {
  try {
    const plan = await getSubscriptionPlanById(req.params.id);
    
    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found'
      });
    }

    res.json({
      success: true,
      data: plan,
      message: 'Subscription plan retrieved'
    });
  } catch (error) {
    console.error('Error fetching subscription plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subscription plan',
      error: error.message
    });
  }
});

/**
 * POST /api/subscriptions
 * Create a new subscription
 */
router.post('/', verify, async (req, res) => {
  try {
    const { planId, paymentMethodId, startTrial } = req.body;

    if (!planId) {
      return res.status(400).json({
        success: false,
        message: 'planId is required'
      });
    }

    // Check if user already has active subscription
    const existingSubscription = await getUserActiveSubscription(req.user.userId);
    if (existingSubscription) {
      return res.status(400).json({
        success: false,
        message: 'User already has an active subscription'
      });
    }

    const result = await createSubscription(
      req.user.userId,
      planId,
      paymentMethodId,
      startTrial || false
    );

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(201).json(result);
  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create subscription',
      error: error.message
    });
  }
});

/**
 * GET /api/subscriptions/my/active
 * Get user's active subscription
 */
router.get('/my/active', verify, async (req, res) => {
  try {
    const subscription = await getUserActiveSubscription(req.user.userId);
    
    res.json({
      success: true,
      data: subscription,
      message: 'Active subscription retrieved'
    });
  } catch (error) {
    console.error('Error fetching active subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch active subscription',
      error: error.message
    });
  }
});

/**
 * GET /api/subscriptions/my/all
 * Get all user's subscriptions
 */
router.get('/my/all', verify, async (req, res) => {
  try {
    const subscriptions = await getUserSubscriptions(req.user.userId);
    
    res.json({
      success: true,
      data: subscriptions,
      message: 'User subscriptions retrieved'
    });
  } catch (error) {
    console.error('Error fetching user subscriptions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subscriptions',
      error: error.message
    });
  }
});

/**
 * PATCH /api/subscriptions/:id/change-plan
 * Change subscription plan
 */
router.patch('/:id/change-plan', verify, async (req, res) => {
  try {
    const { newPlanId } = req.body;

    if (!newPlanId) {
      return res.status(400).json({
        success: false,
        message: 'newPlanId is required'
      });
    }

    const result = await changeSubscriptionPlan(req.params.id, newPlanId, req.user.userId);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Error changing subscription plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change subscription plan',
      error: error.message
    });
  }
});

/**
 * PATCH /api/subscriptions/:id/pause
 * Pause subscription
 */
router.patch('/:id/pause', verify, async (req, res) => {
  try {
    const result = await pauseSubscription(req.params.id, req.user.userId, true);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Error pausing subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to pause subscription',
      error: error.message
    });
  }
});

/**
 * PATCH /api/subscriptions/:id/resume
 * Resume subscription
 */
router.patch('/:id/resume', verify, async (req, res) => {
  try {
    const result = await pauseSubscription(req.params.id, req.user.userId, false);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Error resuming subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resume subscription',
      error: error.message
    });
  }
});

/**
 * DELETE /api/subscriptions/:id
 * Cancel subscription
 */
router.delete('/:id', verify, async (req, res) => {
  try {
    const { cancelAtPeriodEnd } = req.body;

    const result = await cancelSubscription(
      req.params.id,
      req.user.userId,
      cancelAtPeriodEnd !== false
    );

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel subscription',
      error: error.message
    });
  }
});

/**
 * GET /api/subscriptions/:id/billing-history
 * Get subscription billing history
 */
router.get('/:id/billing-history', verify, async (req, res) => {
  try {
    // Verify user owns this subscription
    const sub = await require('../config/database').query(
      `SELECT user_id FROM subscriptions WHERE id = $1`,
      [req.params.id]
    );

    if (sub.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Subscription not found'
      });
    }

    if (sub.rows[0].user_id !== req.user.userId && !req.user.is_admin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const history = await getSubscriptionBillingHistory(req.params.id);

    res.json({
      success: true,
      data: history,
      message: 'Billing history retrieved'
    });
  } catch (error) {
    console.error('Error fetching billing history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch billing history',
      error: error.message
    });
  }
});

/**
 * GET /api/subscriptions/admin/list
 * List all active/trial subscribers with user info (admin only)
 */
router.get('/admin/list', verify, isAdmin, async (req, res) => {
  try {
    const { query: dbQuery } = require('../config/database');
    const result = await dbQuery(
      `SELECT s.id, s.status, s.started_at, s.next_billing_date, s.auto_renew,
              sp.name as plan_name, sp.price, sp.billing_cycle, sp.discount_percentage,
              u.id as user_id, u.email, u.first_name, u.last_name
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       JOIN users u ON s.user_id = u.id
       WHERE s.status IN ('active', 'trial')
       ORDER BY s.started_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch subscribers', error: error.message });
  }
});

/**
 * GET /api/subscriptions/admin/stats
 * Get subscription statistics (admin only)
 */
router.get('/admin/stats', verify, isAdmin, async (req, res) => {
  try {
    const stats = await getSubscriptionStats();

    res.json({
      success: true,
      data: stats,
      message: 'Subscription statistics retrieved'
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics',
      error: error.message
    });
  }
});

/**
 * POST /api/subscriptions/admin/process-billings
 * Process due subscriptions (admin only)
 */
router.post('/admin/process-billings', verify, isAdmin, async (req, res) => {
  try {
    const result = await processSubscriptionBillings();

    res.json({
      success: true,
      data: result,
      message: 'Subscription billings processed'
    });
  } catch (error) {
    console.error('Error processing billings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process billings',
      error: error.message
    });
  }
});

/**
 * POST /api/subscriptions/:id/pay
 * User-initiated payment for a due subscription billing
 */
router.post('/:id/pay', verify, async (req, res) => {
  try {
    const result = await processSingleSubscriptionBilling(req.params.id, req.user.userId);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Error processing payment:', error);
    res.status(500).json({ success: false, message: 'Failed to process payment', error: error.message });
  }
});

module.exports = router;

