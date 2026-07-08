const { query } = require('../config/database');

(async () => {
  try {
    console.log('Running migration: add image_url to products');
    await query("ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(255);");
    console.log('✅ Migration applied: image_url column ensured');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
})();
