const { query } = require('../backend/config/database');

// Migration script to add new features tables
async function migrate() {
  try {
    console.log('🔄 Starting feature migration...\n');

    // 1. Wishlist table
    console.log('📝 Creating wishlist table...');
    await query(`
      CREATE TABLE IF NOT EXISTS wishlist (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, product_id)
      )
    `);
    console.log('✅ Wishlist table created\n');

    // 2. Seller profiles table
    console.log('📝 Creating seller_profiles table...');
    await query(`
      CREATE TABLE IF NOT EXISTS seller_profiles (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        seller_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        store_name VARCHAR(200) NOT NULL,
        store_slug VARCHAR(200) UNIQUE,
        description TEXT,
        logo_url VARCHAR(255),
        banner_url VARCHAR(255),
        phone VARCHAR(20),
        email VARCHAR(100),
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        postal_code VARCHAR(20),
        country VARCHAR(100),
        rating DECIMAL(3,2) DEFAULT 5.0,
        total_reviews INTEGER DEFAULT 0,
        total_sales INTEGER DEFAULT 0,
        is_verified BOOLEAN DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Seller profiles table created\n');

    // 3. Order tracking/Shipment table
    console.log('📝 Creating order_shipments table...');
    await query(`
      CREATE TABLE IF NOT EXISTS order_shipments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        tracking_number VARCHAR(100) UNIQUE,
        carrier VARCHAR(100),
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'shipped', 'in_transit', 'delivered', 'returned')),
        shipped_date TIMESTAMP WITH TIME ZONE,
        delivered_date TIMESTAMP WITH TIME ZONE,
        estimated_delivery TIMESTAMP WITH TIME ZONE,
        location VARCHAR(255),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Order shipments table created\n');

    // 4. Seller ratings/reviews table
    console.log('📝 Creating seller_reviews table...');
    await query(`
      CREATE TABLE IF NOT EXISTS seller_reviews (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        title VARCHAR(200),
        comment TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Seller reviews table created\n');

    // 5. Add image_url column to products if not exists
    console.log('📝 Adding image_url to products table...');
    try {
      await query(`
        ALTER TABLE products 
        ADD COLUMN IF NOT EXISTS image_url VARCHAR(255)
      `);
      console.log('✅ image_url column added to products\n');
    } catch (e) {
      console.log('ℹ️ image_url already exists\n');
    }

    // 6. Add seller_id to products if not exists
    console.log('📝 Ensuring seller_id on products...');
    try {
      await query(`
        ALTER TABLE products 
        ADD COLUMN IF NOT EXISTS seller_id UUID REFERENCES users(id) ON DELETE CASCADE
      `);
      console.log('✅ seller_id column verified on products\n');
    } catch (e) {
      console.log('ℹ️ seller_id already exists\n');
    }

    console.log('🎉 Feature migration completed successfully!\n');
    console.log('📊 New tables created:');
    console.log('   - wishlist');
    console.log('   - seller_profiles');
    console.log('   - order_shipments');
    console.log('   - seller_reviews\n');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrate().then(() => process.exit(0));
