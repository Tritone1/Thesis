const { query } = require("./config/database");

const sqlStatements = [
  "CREATE TABLE IF NOT EXISTS product_bundles (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), name VARCHAR(200) NOT NULL, description TEXT, bundle_price DECIMAL(10, 2) NOT NULL, discount_percentage DECIMAL(5, 2) DEFAULT 0, is_active BOOLEAN DEFAULT true, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS bundle_items (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), bundle_id UUID NOT NULL REFERENCES product_bundles(id) ON DELETE CASCADE, product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, quantity INTEGER DEFAULT 1, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, UNIQUE(bundle_id, product_id))",
  "CREATE TABLE IF NOT EXISTS product_recommendations (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, recommended_product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, recommendation_type VARCHAR(50) NOT NULL, score DECIMAL(3, 2) DEFAULT 1.0, is_active BOOLEAN DEFAULT true, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, UNIQUE(product_id, recommended_product_id, recommendation_type))",
  "CREATE TABLE IF NOT EXISTS product_variants (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, variant_name VARCHAR(100) NOT NULL, sku VARCHAR(100) UNIQUE, price_adjustment DECIMAL(10, 2) DEFAULT 0, stock_quantity INTEGER DEFAULT 0, is_active BOOLEAN DEFAULT true, attributes JSONB, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS promotion_products (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE, product_id UUID, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, UNIQUE(promotion_id, product_id))",
  "CREATE TABLE IF NOT EXISTS popular_products (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE, view_count INTEGER DEFAULT 0, purchase_count INTEGER DEFAULT 0, rating_score DECIMAL(3, 2) DEFAULT 0, popularity_score DECIMAL(8, 2) DEFAULT 0, last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, UNIQUE(product_id))"
];

(async () => {
  try {
    console.log("Initializing merchandising database tables...\n");
    
    for (const sql of sqlStatements) {
      const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/i)[1];
      await query(sql);
      console.log(`Created/verified table: ${tableName}`);
    }
    
    console.log("\nAll merchandising tables initialized successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Error initializing tables:", error.message);
    console.error(error);
    process.exit(1);
  }
})();
