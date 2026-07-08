const { query } = require('./config/database');

(async () => {
  try {
    const result = await query('SELECT id, name, price FROM products LIMIT 5');
    console.log('Sample products in database:');
    result.rows.forEach((row, index) => {
      console.log(`  ${index + 1}. ID: ${row.id}, Name: ${row.name}, Price: $${row.price}`);
    });
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
})();
