const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function testQueries() {
  try {
    console.log('Test 1: Simple SELECT count');
    const count = await pool.query('SELECT COUNT(*) FROM users');
    console.log('Result: ' + count.rows[0].count + ' users total\n');
    
    console.log('Test 2: Get all roles');
    const roles = await pool.query('SELECT DISTINCT role FROM users');
    console.log('Roles found:');
    roles.rows.forEach(row => console.log('  - ' + row.role));
    
    console.log('\nTest 3: Get all users');
    const allUsers = await pool.query('SELECT id, email, role FROM users');
    console.log('Total: ' + allUsers.rows.length + ' users');
    allUsers.rows.forEach((row, idx) => {
      if (idx < 10) {
        console.log('  ' + (idx+1) + '. ' + row.email + ' (' + row.role + ')');
      }
    });
    
    console.log('\nTest 4: Check for admin role');
    const adminCount = await pool.query('SELECT COUNT(*) FROM users WHERE role = ', ['admin']);
    console.log('Admin users: ' + adminCount.rows[0].count);
    
    if (parseInt(adminCount.rows[0].count) > 0) {
      console.log('\nTest 5: Get admin users details');
      const admins = await pool.query('SELECT id, email, password, role FROM users WHERE role = ', ['admin']);
      admins.rows.forEach(row => {
        console.log('Admin:');
        console.log('  Email: ' + row.email);
        console.log('  Password (first 30 chars): ' + (row.password ? row.password.substring(0, 30) : 'NULL'));
      });
    }
    
    await pool.end();
  } catch (error) {
    console.error('Error: ' + error.message);
    process.exit(1);
  }
}

testQueries();
