const bcrypt = require('bcryptjs');
const { query } = require('../config/database');

async function seedAdminUser() {
  try {
    console.log('🌱 Creating admin user for testing...');

    const email = 'testadmin@ecommerce.com';
    const password = 'TestAdmin123!';
    const firstName = 'Test';
    const lastName = 'Administrator';

    // Check if user already exists
    const checkResult = await query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (checkResult.rows.length > 0) {
      console.log('⚠️  Admin user already exists:', email);
      return;
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create admin user
    const result = await query(
      `INSERT INTO users 
       (first_name, last_name, email, password, phone, role, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW()) 
       RETURNING id, email, role`,
      [firstName, lastName, email, hashedPassword, null, 'admin']
    );

    console.log('✅ Admin user created successfully');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log(`   ID: ${result.rows[0].id}`);
    console.log('   Role: admin');
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    process.exit(1);
  }
}

// Run the seeding
seedAdminUser().then(() => {
  console.log('✅ Admin user seeding complete');
  process.exit(0);
}).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
