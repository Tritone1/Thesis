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

async function updatePassword() {
  try {
    const email = 'khuseynov179@gmail.com';
    const newPassword = 'seller123';
    
    console.log('Updating password for:', email);
    
    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    console.log('✅ Password hashed');
    
    // Update password
    const result = await pool.query(
      'UPDATE users SET password = $1, updated_at = NOW() WHERE email = $2 RETURNING id, email, role',
      [hashedPassword, email]
    );
    
    if (result.rows.length === 0) {
      console.log('❌ User not found');
      await pool.end();
      return;
    }
    
    console.log('✅ Password updated successfully!');
    console.log('\n🔐 Login credentials:');
    console.log('   Email:', email);
    console.log('   Password:', newPassword);
    console.log('   Role:', result.rows[0].role);
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

updatePassword();
