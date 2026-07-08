const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function verifyAdminLogin() {
  try {
    const email = 'kanan.hli0@gmail.com';
    const password = 'admin123';
    
    console.log('Checking admin account...');
    console.log('Email:', email);
    
    const result = await pool.query(
      'SELECT id, email, role, password FROM users WHERE email = $1',
      [email]
    );
    
    if (result.rows.length === 0) {
      console.log('❌ User not found in database');
      console.log('\n📝 Need to create this account');
      await pool.end();
      return;
    }
    
    const user = result.rows[0];
    console.log('✅ User found:');
    console.log('   ID:', user.id);
    console.log('   Email:', user.email);
    console.log('   Role:', user.role);
    
    // Verify password
    const isValid = await bcrypt.compare(password, user.password);
    if (isValid) {
      console.log('✅ Password is CORRECT!');
      console.log('\n🔐 Admin credentials verified:');
      console.log('   Email:', email);
      console.log('   Password:', password);
    } else {
      console.log('❌ Password is INCORRECT - will update it');
    }
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

verifyAdminLogin();
