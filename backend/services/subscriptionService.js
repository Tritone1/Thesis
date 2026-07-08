const { query } = require('../config/database');

/**
 * Initialize subscription schema
 */
async function initializeSubscriptionSchema() {
  try {
    // subscription_plans table
    await query(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(100) NOT NULL,
        description TEXT,
        price DECIMAL(10, 2) NOT NULL,
        billing_cycle VARCHAR(20) NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'yearly')),
        trial_days INTEGER DEFAULT 0,
        features JSONB,
        max_orders INTEGER,
        discount_percentage DECIMAL(5, 2) DEFAULT 0,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // subscriptions table
    await query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,
        status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('trial', 'active', 'paused', 'cancelled', 'expired')),
        started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        next_billing_date TIMESTAMP WITH TIME ZONE,
        cancel_at_period_end BOOLEAN DEFAULT false,
        cancelled_at TIMESTAMP WITH TIME ZONE,
        auto_renew BOOLEAN DEFAULT true,
        payment_method_id VARCHAR(255),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // subscription_orders table
    await query(`
      CREATE TABLE IF NOT EXISTS subscription_orders (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
        order_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        next_order_date TIMESTAMP WITH TIME ZONE,
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed', 'skipped')),
        failure_reason TEXT,
        retry_count INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // subscription_billing_history table
    await query(`
      CREATE TABLE IF NOT EXISTS subscription_billing_history (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        billing_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        amount DECIMAL(10, 2),
        billing_cycle_start TIMESTAMP WITH TIME ZONE,
        billing_cycle_end TIMESTAMP WITH TIME ZONE,
        status VARCHAR(50) DEFAULT 'charged' CHECK (status IN ('charged', 'failed', 'refunded', 'pending')),
        transaction_id VARCHAR(255),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes
    await query(`
      CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
      CREATE INDEX IF NOT EXISTS idx_subscriptions_plan ON subscriptions(plan_id);
      CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
      CREATE INDEX IF NOT EXISTS idx_subscriptions_billing_date ON subscriptions(next_billing_date);
      CREATE INDEX IF NOT EXISTS idx_subscription_orders_subscription ON subscription_orders(subscription_id);
      CREATE INDEX IF NOT EXISTS idx_subscription_orders_order ON subscription_orders(order_id);
      CREATE INDEX IF NOT EXISTS idx_subscription_orders_status ON subscription_orders(status);
      CREATE INDEX IF NOT EXISTS idx_subscription_billing_history_subscription ON subscription_billing_history(subscription_id);
      CREATE INDEX IF NOT EXISTS idx_subscription_billing_history_date ON subscription_billing_history(billing_date);
    `);

    console.log('✅ Subscription schema initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize subscription schema:', error.message);
  }
}

/**
 * Get all subscription plans
 */
async function getSubscriptionPlans(activeOnly = true) {
  try {
    let query_text = 'SELECT * FROM subscription_plans';
    if (activeOnly) {
      query_text += ' WHERE is_active = true';
    }
    query_text += ' ORDER BY price ASC';

    const result = await query(query_text);
    return result.rows;
  } catch (error) {
    console.error('Error fetching subscription plans:', error);
    throw error;
  }
}

/**
 * Get subscription plan by ID
 */
async function getSubscriptionPlanById(planId) {
  try {
    const result = await query(
      `SELECT * FROM subscription_plans WHERE id = $1`,
      [planId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching subscription plan:', error);
    throw error;
  }
}

/**
 * Create a new subscription for a user
 */
async function createSubscription(userId, planId, paymentMethodId = null, startTrial = false) {
  try {
    const plan = await getSubscriptionPlanById(planId);
    if (!plan) {
      return {
        success: false,
        message: 'Subscription plan not found'
      };
    }

    // Calculate dates
    const startedAt = new Date();
    let status = 'active';
    let nextBillingDate = new Date();

    if (startTrial && plan.trial_days > 0) {
      status = 'trial';
      nextBillingDate.setDate(nextBillingDate.getDate() + plan.trial_days);
    } else {
      // Calculate next billing date based on cycle
      const cycleDays = plan.billing_cycle === 'yearly' ? 365 : 
                        plan.billing_cycle === 'quarterly' ? 90 : 30;
      nextBillingDate.setDate(nextBillingDate.getDate() + cycleDays);
    }

    const result = await query(
      `INSERT INTO subscriptions (user_id, plan_id, status, started_at, next_billing_date, payment_method_id, auto_renew)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       RETURNING *`,
      [userId, planId, status, startedAt, nextBillingDate, paymentMethodId]
    );

    return {
      success: true,
      data: result.rows[0],
      message: `Subscription to ${plan.name} created successfully`
    };
  } catch (error) {
    console.error('Error creating subscription:', error);
    throw error;
  }
}

/**
 * Get active subscription for user
 */
async function getUserActiveSubscription(userId) {
  try {
    const result = await query(
      `SELECT s.*, sp.name as plan_name, sp.price, sp.billing_cycle, sp.discount_percentage
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       WHERE s.user_id = $1 AND s.status IN ('trial', 'active')
       ORDER BY s.created_at DESC
       LIMIT 1`,
      [userId]
    );
    const sub = result.rows[0] || null;

    if (!sub) return null;

    // If the next billing date has passed and payment wasn't recorded, mark subscription as expired
    try {
      const now = new Date();
      if (sub.next_billing_date && new Date(sub.next_billing_date) <= now) {
        await query(
          `UPDATE subscriptions SET status = 'expired', updated_at = NOW() WHERE id = $1`,
          [sub.id]
        );
        return null;
      }
    } catch (err) {
      console.error('Error expiring overdue subscription:', err);
    }

    return sub;
  } catch (error) {
    console.error('Error fetching user subscription:', error);
    throw error;
  }
}

/**
 * Get all subscriptions for user (including inactive)
 */
async function getUserSubscriptions(userId) {
  try {
    const result = await query(
      `SELECT s.*, sp.name as plan_name, sp.price, sp.billing_cycle
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching user subscriptions:', error);
    throw error;
  }
}

/**
 * Upgrade or downgrade subscription
 */
async function changeSubscriptionPlan(subscriptionId, newPlanId, userId) {
  try {
    // Verify user owns subscription
    const subResult = await query(
      `SELECT * FROM subscriptions WHERE id = $1`,
      [subscriptionId]
    );

    if (subResult.rows.length === 0) {
      return {
        success: false,
        message: 'Subscription not found'
      };
    }

    if (subResult.rows[0].user_id !== userId) {
      return {
        success: false,
        message: 'Not authorized to change this subscription'
      };
    }

    const newPlan = await getSubscriptionPlanById(newPlanId);
    if (!newPlan) {
      return {
        success: false,
        message: 'New plan not found'
      };
    }

    // Update subscription
    const result = await query(
      `UPDATE subscriptions 
       SET plan_id = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [subscriptionId, newPlanId]
    );

    return {
      success: true,
      data: result.rows[0],
      message: `Subscription changed to ${newPlan.name}`
    };
  } catch (error) {
    console.error('Error changing subscription plan:', error);
    throw error;
  }
}

/**
 * Cancel subscription
 */
async function cancelSubscription(subscriptionId, userId, cancelAtPeriodEnd = true) {
  try {
    // Verify user owns subscription
    const subResult = await query(
      `SELECT * FROM subscriptions WHERE id = $1`,
      [subscriptionId]
    );

    if (subResult.rows.length === 0) {
      return {
        success: false,
        message: 'Subscription not found'
      };
    }

    if (subResult.rows[0].user_id !== userId) {
      return {
        success: false,
        message: 'Not authorized to cancel this subscription'
      };
    }

    const status = cancelAtPeriodEnd ? 'active' : 'cancelled';
    const cancelledAt = cancelAtPeriodEnd ? null : new Date();

    const result = await query(
      `UPDATE subscriptions 
       SET status = $2, cancel_at_period_end = $3, cancelled_at = $4, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [subscriptionId, status, !cancelAtPeriodEnd, cancelledAt]
    );

    return {
      success: true,
      data: result.rows[0],
      message: cancelAtPeriodEnd 
        ? 'Subscription will be cancelled at the end of the billing period'
        : 'Subscription cancelled immediately'
    };
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    throw error;
  }
}

/**
 * Pause/Resume subscription
 */
async function pauseSubscription(subscriptionId, userId, pause = true) {
  try {
    const subResult = await query(
      `SELECT * FROM subscriptions WHERE id = $1`,
      [subscriptionId]
    );

    if (subResult.rows.length === 0) {
      return {
        success: false,
        message: 'Subscription not found'
      };
    }

    if (subResult.rows[0].user_id !== userId) {
      return {
        success: false,
        message: 'Not authorized'
      };
    }

    const newStatus = pause ? 'paused' : 'active';

    const result = await query(
      `UPDATE subscriptions 
       SET status = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [subscriptionId, newStatus]
    );

    return {
      success: true,
      data: result.rows[0],
      message: pause ? 'Subscription paused' : 'Subscription resumed'
    };
  } catch (error) {
    console.error('Error pausing subscription:', error);
    throw error;
  }
}

/**
 * Record subscription billing event
 */
async function recordBillingHistory(subscriptionId, amount, cycleStart, cycleEnd, status = 'charged', transactionId = null) {
  try {
    const result = await query(
      `INSERT INTO subscription_billing_history (subscription_id, amount, billing_cycle_start, billing_cycle_end, status, transaction_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [subscriptionId, amount, cycleStart, cycleEnd, status, transactionId]
    );

    return result.rows[0];
  } catch (error) {
    console.error('Error recording billing history:', error);
    throw error;
  }
}

/**
 * Get subscription billing history
 */
async function getSubscriptionBillingHistory(subscriptionId) {
  try {
    const result = await query(
      `SELECT * FROM subscription_billing_history 
       WHERE subscription_id = $1
       ORDER BY billing_date DESC`,
      [subscriptionId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching billing history:', error);
    throw error;
  }
}

/**
 * Get subscription statistics (admin)
 */
async function getSubscriptionStats() {
  try {
    const totalResult = await query(
      `SELECT 
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_subscriptions,
        COUNT(CASE WHEN status = 'trial' THEN 1 END) as trial_subscriptions,
        COUNT(CASE WHEN status = 'paused' THEN 1 END) as paused_subscriptions,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_subscriptions,
        SUM(sp.price) as monthly_recurring_revenue
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       WHERE s.status IN ('active', 'trial')`
    );

    const plansResult = await query(
      `SELECT sp.name, COUNT(s.id) as subscriber_count, sp.price
       FROM subscription_plans sp
       LEFT JOIN subscriptions s ON sp.id = s.plan_id AND s.status IN ('active', 'trial')
       GROUP BY sp.id, sp.name, sp.price
       ORDER BY subscriber_count DESC`
    );

    return {
      total: totalResult.rows[0],
      byPlan: plansResult.rows
    };
  } catch (error) {
    console.error('Error getting subscription stats:', error);
    throw error;
  }
}

/**
 * Process due subscriptions (called by task scheduler)
 */
async function processSubscriptionBillings() {
  try {
    const now = new Date();
    
    // Find subscriptions due for billing
    const dueSubscriptions = await query(
      `SELECT s.*, sp.price, sp.billing_cycle, sp.discount_percentage
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       WHERE s.status IN ('active', 'trial')
       AND s.next_billing_date <= $1
       AND s.auto_renew = true
       AND (s.cancel_at_period_end = false OR s.cancelled_at IS NULL)`,
      [now]
    );

    let processed = 0;
    let failed = 0;

    for (const sub of dueSubscriptions.rows) {
      try {
        // Calculate next billing date
        const nextBillingDate = new Date();
        const cycleDays = sub.billing_cycle === 'yearly' ? 365 : 
                         sub.billing_cycle === 'quarterly' ? 90 : 30;
        nextBillingDate.setDate(nextBillingDate.getDate() + cycleDays);

        // Record billing
        await recordBillingHistory(
          sub.id,
          sub.price,
          now,
          nextBillingDate,
          'charged',
          null
        );

        // Update next billing date
        await query(
          `UPDATE subscriptions 
           SET next_billing_date = $2, updated_at = NOW()
           WHERE id = $1`,
          [sub.id, nextBillingDate]
        );

        processed++;
      } catch (err) {
        console.error('Error processing subscription:', err);
        failed++;
      }
    }

    return {
      processed,
      failed,
      total: dueSubscriptions.rows.length
    };
  } catch (error) {
    console.error('Error processing subscription billings:', error);
    throw error;
  }
}

/**
 * Process a single subscription payment (user-initiated)
 */
async function processSingleSubscriptionBilling(subscriptionId, userId) {
  try {
    const subResult = await query(
      `SELECT s.*, sp.price, sp.billing_cycle, sp.discount_percentage, sp.name as plan_name
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       WHERE s.id = $1`,
      [subscriptionId]
    );

    if (subResult.rows.length === 0) {
      return { success: false, message: 'Subscription not found' };
    }

    const sub = subResult.rows[0];

    if (sub.user_id !== userId) {
      return { success: false, message: 'Not authorized to pay for this subscription' };
    }

    const now = new Date();
    const nextBilling = sub.next_billing_date ? new Date(sub.next_billing_date) : null;

    // Only allow user-initiated payment when a billing is due
    if (nextBilling && nextBilling > now) {
      return { success: false, message: 'No payment due yet' };
    }

    // Calculate next billing date based on cycle
    const nextBillingDate = new Date();
    const cycleDays = sub.billing_cycle === 'yearly' ? 365 :
                      sub.billing_cycle === 'quarterly' ? 90 : 30;
    nextBillingDate.setDate(nextBillingDate.getDate() + cycleDays);

    // For now we simulate charging by recording billing history as 'charged'
    await recordBillingHistory(
      subscriptionId,
      sub.price,
      now,
      nextBillingDate,
      'charged',
      null
    );

    // Update subscription next billing date
    const updateRes = await query(
      `UPDATE subscriptions SET next_billing_date = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [subscriptionId, nextBillingDate]
    );

    return {
      success: true,
      data: updateRes.rows[0],
      message: `Payment for ${sub.plan_name} recorded successfully`
    };
  } catch (error) {
    console.error('Error processing single subscription billing:', error);
    throw error;
  }
}

module.exports = {
  initializeSubscriptionSchema,
  getSubscriptionPlans,
  getSubscriptionPlanById,
  createSubscription,
  getUserActiveSubscription,
  getUserSubscriptions,
  changeSubscriptionPlan,
  cancelSubscription,
  pauseSubscription,
  recordBillingHistory,
  getSubscriptionBillingHistory,
  getSubscriptionStats,
  processSubscriptionBillings
  , processSingleSubscriptionBilling
};
