const { query } = require('../config/database');

(async () => {
  try {
    console.log('Running migration: add seller_product_id to products');

    await query('BEGIN');

    await query("ALTER TABLE products ADD COLUMN IF NOT EXISTS seller_product_id INTEGER;");

    console.log('Populating seller_product_id for existing products...');
    await query(`
      WITH numbered AS (
        SELECT id, seller_id,
               ROW_NUMBER() OVER (PARTITION BY seller_id ORDER BY COALESCE(created_at, '1970-01-01'::timestamptz), id) AS rn
        FROM products
        WHERE seller_id IS NOT NULL
      )
      UPDATE products p
      SET seller_product_id = n.rn
      FROM numbered n
      WHERE p.id = n.id;
    `);

    console.log('Creating unique index (seller_id, seller_product_id)...');
    await query("CREATE UNIQUE INDEX IF NOT EXISTS idx_products_seller_product_id ON products (seller_id, seller_product_id);");

    console.log('Creating trigger function assign_seller_product_id...');
    await query(`
      CREATE OR REPLACE FUNCTION assign_seller_product_id()
      RETURNS TRIGGER AS $$
      DECLARE
        max_id integer;
      BEGIN
        IF NEW.seller_id IS NULL THEN
          RETURN NEW;
        END IF;
        -- serialize inserts per seller to avoid races
        PERFORM pg_advisory_xact_lock(hashtext(NEW.seller_id::text)::bigint);
        SELECT COALESCE(MAX(seller_product_id), 0) INTO max_id
        FROM products
        WHERE seller_id = NEW.seller_id;
        NEW.seller_product_id := max_id + 1;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await query(`DROP TRIGGER IF EXISTS trg_assign_seller_product_id ON products;`);
    await query(`
      CREATE TRIGGER trg_assign_seller_product_id
      BEFORE INSERT ON products
      FOR EACH ROW
      WHEN (NEW.seller_id IS NOT NULL)
      EXECUTE FUNCTION assign_seller_product_id();
    `);

    await query('COMMIT');

    console.log('✅ Migration applied: seller_product_id ensured, populated, index and trigger created');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    try { await query('ROLLBACK'); } catch(e){}
    process.exit(1);
  }
})();
