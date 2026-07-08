const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkTables() {
  try {
    console.log('Connecting to database...');
    
    // Get all tables
    const result = await pool.query('SELECT table_name FROM information_schema.tables WHERE table_schema = ' + "'public'");
    
    console.log('Tables in database:');
    result.rows.forEach(row => {
      console.log('- ' + row.table_name);
    });
    
    // Try to describe the users table
    const descResult = await pool.query('SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ' + "'users'");
    
    console.log('\nColumns in users table:');
    descResult.rows.forEach(row => {
      console.log('- ' + row.column_name + ' (' + row.data_type + ')');
    });
    
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('Error: ' + error.message);
    process.exit(1);
  }
}

checkTables();
