const { query } = require('./config/database');

(async () => {
  try {
    console.log('Testing database connection...');
    const result = await query('SELECT NOW()');
    console.log('✓ Database connection successful');
    
    const productCount = await query('SELECT COUNT(*) FROM products');
    console.log(`✓ Product count: ${productCount.rows[0].count}`);
    
    process.exit(0);
  } catch (error) {
    console.error('✗ Error:', error.message);
    process.exit(1);
  }
})();
