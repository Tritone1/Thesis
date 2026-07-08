const { query } = require('../backend/config/database');

async function checkMigration() {
  try {
    console.log('📋 Checking migration status...\n');
    
    // Check if new tables exist
    const tables = [
      'user_notification_preferences',
      'inventory_history',
      'review_moderation_queue',
      'review_approval_queue',
      'seller_metrics',
      'seller_payouts',
      'payout_items',
      'wishlist',
      'seller_profiles',
      'order_shipments',
      'seller_reviews'
    ];
    
    console.log('🔍 Checking for new tables:\n');
    
    for (const tableName of tables) {
      try {
        const result = await query(
          `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = $1`,
          [tableName]
        );
        const exists = result.rows[0].count > 0;
        console.log(`${exists ? '✅' : '❌'} ${tableName}`);
      } catch (err) {
        console.log(`❓ ${tableName} - Error checking`);
      }
    }
    
    console.log('\n🎉 Migration verification completed!');
  } catch (err) {
    console.error('Error:', err);
  }
}

checkMigration();
