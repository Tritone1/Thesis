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
    console.log('Connecting to database...');
    
    // Query 1: Check for admin users
    console.log('\n=== QUERY 1: Admin Users ===');
    const adminResult = await pool.query('SELECT id, email, password, role FROM users WHERE role =  LIMIT 5', ['admin']);
    
    if (adminResult.rows.length > 0) {
      console.log('Admin users found: ' + adminResult.rows.length);
      adminResult.rows.forEach((row, idx) => {
        console.log('\nAdmin User #' + (idx + 1) + ':');
        console.log('  ID: ' + row.id);
        console.log('  Email: ' + row.email);
        console.log('  Role: ' + row.role);
        console.log('  Password Hash: ' + (row.password ? row.password.substring(0, 20) + '...' : 'NULL'));
      });
    } else {
      console.log('No admin users found. Checking all users...');
      
      // Query 2: Check all users
      console.log('\n=== QUERY 2: All Users in Database ===');
      const allUsersResult = await pool.query('SELECT id, email, role FROM users LIMIT 10');
      
      if (allUsersResult.rows.length > 0) {
        console.log('Total users found: ' + allUsersResult.rows.length);
        allUsersResult.rows.forEach((row, idx) => {
          console.log((idx + 1) + '. Email: ' + row.email + ', Role: ' + row.role + ', ID: ' + row.id.substring(0, 8) + '...');
        });
      } else {
        console.log('No users found in the database.');
      }
    }
    
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('Error: ' + error.message);
    process.exit(1);
  }
}

checkAdminUsers();
