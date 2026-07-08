const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkUsers() {
  try {
    console.log('=== DATABASE USER QUERY RESULTS ===\n');
    
    // Query 1: Check for admin users without parameters
    console.log('Query 1: SELECT id, email, password, role FROM users WHERE role = ' + "'admin'");
    const adminResult = await pool.query('SELECT id, email, password, role FROM users WHERE role = ' + "'admin'");
    
    if (adminResult.rows.length > 0) {
      console.log('Admin users found: ' + adminResult.rows.length + '\n');
      adminResult.rows.forEach((row, idx) => {
        console.log('Admin User #' + (idx + 1) + ':');
        console.log('  ID: ' + row.id);
        console.log('  Email: ' + row.email);
        console.log('  Role: ' + row.role);
        console.log('  Password Hash: ' + (row.password ? row.password.substring(0, 30) + '...' : 'NULL'));
        console.log('');
      });
    } else {
      console.log('No admin users found.\n');
    }
    
    // Query 2: Check all users
    console.log('Query 2: SELECT id, email, role FROM users (LIMIT 10)');
    const allUsersResult = await pool.query('SELECT id, email, role FROM users');
    
    console.log('\nAll Users in Database:');
    console.log('Total users: ' + allUsersResult.rows.length + '\n');
    let count = 0;
    allUsersResult.rows.forEach((row, idx) => {
      if (count < 10) {
        console.log((idx + 1) + '. Email: ' + row.email + ' | Role: ' + row.role);
        count++;
      }
    });
    if (allUsersResult.rows.length > 10) {
      console.log('... and ' + (allUsersResult.rows.length - 10) + ' more users');
    }
    
    await pool.end();
    console.log('\n=== QUERY COMPLETE ===');
  } catch (error) {
    console.error('Database Error: ' + error.message);
    process.exit(1);
  }
}

checkUsers();
