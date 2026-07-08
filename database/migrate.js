const { query } = require('../backend/config/database');

// Migration script to convert to multi-vendor marketplace
async function migrate() {
  try {
    console.log('🔄 Starting migration to multi-vendor marketplace...\n');

    // 1. Add seller_id column to products table if it doesn't exist
    console.log('📝 Adding seller_id to products table...');
    await query(`
      ALTER TABLE products 
      ADD COLUMN IF NOT EXISTS seller_id UUID REFERENCES users(id) ON DELETE CASCADE
    `);
    console.log('✅ seller_id added to products table\n');

    // 2. Drop old constraint and add new one with proper roles
    console.log('📝 Updating role constraint to support buyer/seller...');
    try {
      // Drop old constraint if it exists
      await query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`);
    } catch (e) {
      // Ignore if constraint doesn't exist
    }
    
    // Add column if it doesn't exist
    try {
      await query(`
        ALTER TABLE users 
        ADD COLUMN role VARCHAR(20) DEFAULT 'buyer'
      `);
    } catch (e) {
      // Column likely already exists
    }
    
    // Add new constraint with all roles
    await query(`
      ALTER TABLE users 
      ADD CONSTRAINT users_role_check CHECK (role IN ('customer', 'admin', 'buyer', 'seller'))
    `);
    console.log('✅ role column updated with new constraint\n');

    // 3. Create a seller if one doesn't exist (for testing)
    console.log('📝 Checking for existing sellers...');
    const sellerCheck = await query(
      `SELECT COUNT(*) as count FROM users WHERE role = 'seller'`
    );

    if (sellerCheck.rows[0].count === 0) {
      console.log('📝 Creating test seller account...');
      
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('seller123', 10);
      
      const sellerResult = await query(
        `INSERT INTO users (email, password, first_name, last_name, role) 
         VALUES ($1, $2, $3, $4, $5) 
         RETURNING id, email, role`,
        ['seller@example.com', hashedPassword, 'Test', 'Seller', 'seller']
      );
      
      console.log('✅ Test seller created:');
      console.log(`   Email: ${sellerResult.rows[0].email}`);
      console.log(`   Password: seller123`);
      console.log(`   Role: ${sellerResult.rows[0].role}\n`);
    } else {
      console.log(`✅ Sellers already exist (${sellerCheck.rows[0].count} found)\n`);
    }

    // 4. Update existing products to have seller_id (assign to first seller if no seller_id)
    console.log('📝 Assigning products to sellers (if needed)...');
    
    const productsWithoutSeller = await query(
      `SELECT COUNT(*) as count FROM products WHERE seller_id IS NULL`
    );
    
    if (productsWithoutSeller.rows[0].count > 0) {
      // Get or create a default seller
      const sellerResult = await query(
        `SELECT id FROM users WHERE role = 'seller' LIMIT 1`
      );
      
      if (sellerResult.rows.length > 0) {
        const sellerId = sellerResult.rows[0].id;
        await query(
          `UPDATE products SET seller_id = $1 WHERE seller_id IS NULL`,
          [sellerId]
        );
        console.log(`✅ Assigned ${productsWithoutSeller.rows[0].count} products to seller\n`);
      }
    } else {
      console.log('✅ All products already have sellers\n');
    }

    console.log('🎉 Migration completed successfully!\n');
    console.log('📊 Summary:');
    console.log('   - Products now linked to sellers');
    console.log('   - Users can have roles: buyer, seller, admin');
    console.log('   - Test seller account created if needed\n');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrate().then(() => process.exit(0));
