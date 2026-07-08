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
    console.log('Connecting to database...\n');
    
    // Query 1: Check for admin users
    console.log('=== QUERY 1: Admin Users ===');
    let query1 = 'SELECT id, email, password, role FROM users WHERE role = ';
    const adminResult = await pool.query(query1, ['admin']);
    
    if (adminResult.rows.length > 0) {
      console.log('Admin users found: ' + adminResult.rows.length);
      adminResult.rows.forEach((row, idx) => {
        console.log('\nAdmin User #' + (idx + 1) + ':');
        console.log('  ID: ' + row.id);
        console.log('  Email: ' + row.email);
        console.log('  Role: ' + row.role);
        console.log('  Password Hash: ' + (row.password ? row.password.substring(0, 30) + '...' : 'NULL'));
      });
    } else {
      console.log('No admin users found.\n');
      
      // Query 2: Check all users
      console.log('=== QUERY 2: All Users in Database ===');
      const allUsersResult = await pool.query('SELECT id, email, role FROM users');
      
      if (allUsersResult.rows.length > 0) {
        console.log('Total users found: ' + allUsersResult.rows.length + '\n');
        let count = 0;
        allUsersResult.rows.forEach((row, idx) => {
          if (count < 10) {
            console.log((idx + 1) + '. Email: ' + row.email + ', Role: ' + row.role);
            count++;
          }
        });
      } else {
        console.log('No users found in the database.');
      }
    }
    
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('\nDatabase Error: ' + error.message);
    console.error('Code: ' + error.code);
    process.exit(1);
  }
}

checkUsers();
