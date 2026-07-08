const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkAdminUsers() {
  try {
    console.log('Connecting to database...');
    
    // Query 1: Check for admin users
    console.log('\n--- Query 1: Admin Users ---');
    const adminResult = await pool.query(
      'SELECT id, email, password, role FROM users WHERE role =  LIMIT 5',
      ['admin']
    );
    
    if (adminResult.rows.length > 0) {
      console.log('Admin users found:');
      console.log(adminResult.rows);
    } else {
      console.log('No admin users found. Checking all users...');
      
      // Query 2: Check all users
      const allUsersResult = await pool.query(
        'SELECT id, email, role FROM users LIMIT 10'
      );
      
      console.log('\n--- Query 2: All Users ---');
      if (allUsersResult.rows.length > 0) {
        console.log('Users found:');
        console.log(allUsersResult.rows);
      } else {
        console.log('No users found in the database.');
      }
    }
    
    await pool.end();
  } catch (error) {
    console.error('Database connection error:', error.message);
    process.exit(1);
  }
}

checkAdminUsers();
