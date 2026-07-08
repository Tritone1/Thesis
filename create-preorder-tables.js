const { query } = require('./backend/config/database');

async function createPreOrderTables() {
  try {
    console.log('📚 Creating pre-order related tables...');

    // Pre-orders table
    console.log('⏳ Creating pre_orders table...');
    await query(`
      CREATE TABLE IF NOT EXISTS pre_orders (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
        email VARCHAR(255),
        expected_date TIMESTAMP WITH TIME ZONE,
        pre_order_price DECIMAL(10, 2),
        status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'fulfilled', 'cancelled')),
        notification_sent BOOLEAN DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ pre_orders table created');

    // Back-orders table  
    console.log('⏳ Creating back_orders table...');
    await query(`
      CREATE TABLE IF NOT EXISTS back_orders (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
        expected_restock TIMESTAMP WITH TIME ZONE,
        priority_position INTEGER DEFAULT 1,
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'notified', 'fulfilled', 'cancelled')),
        notification_sent BOOLEAN DEFAULT false,
        sent_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ back_orders table created');

    // Pre-order notifications table
    console.log('⏳ Creating pre_order_notifications table...');
    await query(`
      CREATE TABLE IF NOT EXISTS pre_order_notifications (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        pre_order_id UUID REFERENCES pre_orders(id) ON DELETE CASCADE,
        notification_type VARCHAR(50) CHECK (notification_type IN ('shipment_ready', 'item_available', 'status_update')),
        sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ pre_order_notifications table created');

    // Create indexes
    console.log('⏳ Creating indexes...');
    await query(`CREATE INDEX IF NOT EXISTS idx_pre_orders_user ON pre_orders(user_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_pre_orders_product ON pre_orders(product_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_pre_orders_status ON pre_orders(status);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_back_orders_order ON back_orders(order_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_back_orders_product ON back_orders(product_id);`);
    console.log('✅ Indexes created');

    console.log('✅ All pre-order tables initialized successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

createPreOrderTables();
