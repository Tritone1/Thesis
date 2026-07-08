/**
 * User Notification Preferences Service
 * Manages user email and notification settings
 */

const { query } = require('../config/database');

/**
 * Get user notification preferences
 */
async function getUserPreferences(userId) {
  try {
    const result = await query(
      `SELECT * FROM user_notification_preferences WHERE user_id = $1`,
      [userId]
    );
    
    if (result.rows.length === 0) {
      // Return defaults if no preferences exist
      return {
        user_id: userId,
        email_orders: true,
        email_promotions: false,
        email_updates: true,
        email_newsletters: false,
        email_reviews: true,
        sms_notifications: false,
        two_factor_enabled: false
      };
    }
    
    return result.rows[0];
  } catch (error) {
    console.error('Error fetching notification preferences:', error);
    throw error;
  }
}

/**
 * Create default notification preferences for new user
 */
async function createDefaultPreferences(userId) {
  try {
    await query(`
      INSERT INTO user_notification_preferences 
      (user_id, email_orders, email_promotions, email_updates, email_newsletters, email_reviews, sms_notifications, two_factor_enabled)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (user_id) DO NOTHING
    `, [userId, true, false, true, false, true, false, false]);
    
    return getUserPreferences(userId);
  } catch (error) {
    console.error('Error creating default preferences:', error);
    throw error;
  }
}

/**
 * Update notification preferences
 */
async function updatePreferences(userId, preferences) {
  try {
    const allowedFields = [
      'email_orders',
      'email_promotions',
      'email_updates',
      'email_newsletters',
      'email_reviews',
      'sms_notifications',
      'two_factor_enabled'
    ];

    const updates = [];
    const values = [userId];
    let paramIndex = 2;

    for (const field of allowedFields) {
      if (field in preferences) {
        updates.push(`${field} = $${paramIndex}`);
        values.push(preferences[field]);
        paramIndex++;
      }
    }

    if (updates.length === 0) {
      return getUserPreferences(userId);
    }

    updates.push('updated_at = NOW()');

    await query(
      `UPDATE user_notification_preferences 
       SET ${updates.join(', ')}
       WHERE user_id = $1`,
      values
    );

    return getUserPreferences(userId);
  } catch (error) {
    console.error('Error updating preferences:', error);
    throw error;
  }
}

/**
 * Check if user wants email for specific type
 */
async function shouldSendEmail(userId, emailType) {
  try {
    const preferences = await getUserPreferences(userId);
    
    const emailTypeMap = {
      'order_confirmation': preferences.email_orders,
      'order_status': preferences.email_orders,
      'return_approval': preferences.email_orders,
      'return_rejection': preferences.email_orders,
      'promotion': preferences.email_promotions,
      'newsletter': preferences.email_newsletters,
      'product_review': preferences.email_reviews,
      'account_update': preferences.email_updates,
      'security_alert': true, // Always send security alerts
      'password_reset': true // Always send password reset
    };
    
    return emailTypeMap[emailType] !== false;
  } catch (error) {
    console.error('Error checking email preference:', error);
    return true; // Default to sending if there's an error
  }
}

module.exports = {
  getUserPreferences,
  createDefaultPreferences,
  updatePreferences,
  shouldSendEmail
};
