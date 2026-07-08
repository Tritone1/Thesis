const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkAdminUsers() {
  try {
    console.log('Connecting to database at ' + process.env.DB_HOST);
    
    // Test connection
    const testResult = await pool.query('SELECT NOW()');
    console.log('Connected successfully! Current time: ' + testResult.rows[0].now);
    
    // Query 1: Check for admin users
    console.log('\n--- Query 1: Admin Users ---');
    const adminResult = await pool.query('SELECT id, email, password, role FROM users WHERE role = ', ['admin']);
    
    if (adminResult.rows.length > 0) {
      console.log('Admin users found:');
      adminResult.rows.forEach(row => {
        console.log('ID: ' + row.id + ', Email: ' + row.email + ', Role: ' + row.role);
      });
    } else {
      console.log('No admin users found. Checking all users...');
      
      // Query 2: Check all users
      const allUsersResult = await pool.query('SELECT id, email, role FROM users');
      
      console.log('\n--- Query 2: All Users ---');
      if (allUsersResult.rows.length > 0) {
        console.log('Total users found: ' + allUsersResult.rows.length);
        allUsersResult.rows.forEach(row => {
          console.log('ID: ' + row.id + ', Email: ' + row.email + ', Role: ' + row.role);
        });
      } else {
        console.log('No users found in the database.');
      }
    }
    
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('Database error: ' + error.message);
    process.exit(1);
  }
}

checkAdminUsers();
