const { query } = require("./config/database");

(async () => {
  try {
    console.log("Verifying merchandising tables...\n");
    
    const tables = ["product_bundles", "bundle_items", "product_recommendations", "product_variants", "promotion_products", "popular_products"];
    
    for (const tableName of tables) {
      const result = await query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_name = $1
        ) as exists
      `, [tableName]);
      
      const exists = result.rows[0].exists;
      console.log(`✓ Table ${tableName}: ${exists ? "EXISTS" : "NOT FOUND"}`);
    }
    
    console.log("\nTable verification complete!");
    process.exit(0);
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
})();
