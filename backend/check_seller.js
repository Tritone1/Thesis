const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function checkSeller() {
  try {
    console.log('Checking for seller lhuseynov179@gmail.com...');
    
    const result = await pool.query(
      'SELECT id, email, role, password FROM users WHERE email = $1',
      ['lhuseynov179@gmail.com']
    );
    
    if (result.rows.length > 0) {
      const user = result.rows[0];
      console.log('✅ User found:');
      console.log('   ID:', user.id);
      console.log('   Email:', user.email);
      console.log('   Role:', user.role);
      console.log('   Has password hash:', !!user.password);
      console.log('   Password hash length:', user.password ? user.password.length : 0);
    } else {
      console.log('❌ User NOT found in database');
      console.log('\nChecking all users...');
      const allUsers = await pool.query('SELECT id, email, role FROM users LIMIT 10');
      console.log('Total users in DB:', allUsers.rows.length);
      console.log(allUsers.rows);
    }
    
    await pool.end();
  } catch (error) {
    console.error('❌ Database error:', error.message);
    process.exit(1);
  }
}

checkSeller();
