const { query } = require('../config/database');

(async () => {
  try {
    console.log('Adjusting SKU uniqueness: make SKU unique per seller and add global public_code');

    // Check for existing duplicate SKUs for the same seller (these must be resolved first)
    const dup = await query(`
      SELECT seller_id, sku, COUNT(*) as cnt
      FROM products
      GROUP BY seller_id, sku
      HAVING COUNT(*) > 1
      LIMIT 10
    `);

    if (dup.rows.length > 0) {
      console.error('Aborting: found duplicate (seller_id, sku) pairs. Resolve these first. Sample:');
      console.table(dup.rows);
      process.exit(2);
    }

    // Drop any existing unique constraint/index on sku
    console.log('Dropping existing global unique constraint/index on sku (if any)');
    try { await query("ALTER TABLE products DROP CONSTRAINT IF EXISTS products_sku_key;"); } catch(e) {}
    try { await query("DROP INDEX IF EXISTS idx_products_sku;"); } catch(e) {}
    try { await query("DROP INDEX IF EXISTS idx_products_sku_unique;"); } catch(e) {}

    // Create per-seller unique index
    console.log('Creating unique index on (seller_id, sku)');
    await query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_products_seller_sku ON products (seller_id, sku) WHERE seller_id IS NOT NULL;`);

    // Add global public_code (human readable unique id) backed by a sequence
    console.log('Creating sequence and public_code column');
    await query(`CREATE SEQUENCE IF NOT EXISTS product_public_code_seq START 100000;`);
    await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS public_code VARCHAR(50);`);

    // Populate existing rows that lack public_code
    console.log('Populating public_code for existing products (if any)');
    await query(`UPDATE products SET public_code = 'PR' || LPAD(nextval('product_public_code_seq')::text,6,'0') WHERE public_code IS NULL;`);

    // Set default for future inserts and add unique index
    await query(`ALTER TABLE products ALTER COLUMN public_code SET DEFAULT ('PR' || LPAD(nextval('product_public_code_seq')::text,6,'0'));`);
    await query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_products_public_code ON products (public_code);`);

    console.log('✅ Completed SKU uniqueness adjustment successfully');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration error:', err);
    process.exit(1);
  }
})();
