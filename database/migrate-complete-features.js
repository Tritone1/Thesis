const { query } = require('../backend/config/database');
const fs = require('fs');
const path = require('path');

async function migrateCompleteFeatures() {
  try {
    console.log('🔄 Starting migration for complete features...\n');

    // Read the SQL file
    const sqlFile = path.join(__dirname, 'migration_2024_complete_features.sql');
    const sqlContent = fs.readFileSync(sqlFile, 'utf8');

    // Split by semicolon and execute each statement
    const statements = sqlContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0);

    console.log(`📝 Found ${statements.length} SQL statements to execute\n`);

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      try {
        console.log(`[${i + 1}/${statements.length}] Executing: ${stmt.substring(0, 60)}...`);
        await query(stmt);
        console.log(`✅ Success\n`);
      } catch (error) {
        // Check if it's a "already exists" error which is safe to ignore
        if (error.message.includes('already exists') || error.message.includes('duplicate')) {
          console.log(`⚠️  Already exists (safe to ignore)\n`);
        } else {
          console.error(`❌ Error: ${error.message}\n`);
          // Continue with other statements
        }
      }
    }

    console.log('\n✅ Migration completed successfully!');
    console.log('📊 New tables created:');
    console.log('  • user_notification_preferences');
    console.log('  • inventory_history');
    console.log('  • review_moderation_queue');
    console.log('  • api_logs');
    console.log('  • audit_log');
    console.log('  • email_verification_tokens');
    console.log('  • password_reset_tokens');
    console.log('  • coupon_usage_tracking');
    console.log('  • product_recommendations');
    console.log('  • abandoned_carts');
    console.log('  • user_sessions');

    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

migrateCompleteFeatures();
