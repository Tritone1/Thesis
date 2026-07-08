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

async function createSellerAccount() {
  try {
    const email = 'khuseynov179@gmail.com';
    const password = 'seller123';
    
    console.log('Creating seller account...');
    console.log('Email:', email);
    
    // Check if user already exists
    const checkResult = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    
    if (checkResult.rows.length > 0) {
      console.log('❌ Account already exists with this email');
      await pool.end();
      return;
    }
    
    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    console.log('✅ Password hashed');
    
    // Insert user
    const result = await pool.query(
      `INSERT INTO users (first_name, last_name, email, password, phone, role, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
       RETURNING id, email, role`,
      ['Kanan', 'Huseynov', email, hashedPassword, null, 'seller']
    );
    
    const user = result.rows[0];
    console.log('✅ Seller account created successfully!');
    console.log('   ID:', user.id);
    console.log('   Email:', user.email);
    console.log('   Role:', user.role);
    console.log('\n📝 You can now login with:');
    console.log('   Email:', email);
    console.log('   Password:', password);
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error creating account:', error.message);
    process.exit(1);
  }
}

createSellerAccount();
