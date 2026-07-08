const fs = require('fs');
const path = require('path');
const { query } = require('./backend/config/database');

async function initializeSchema() {
  try {
    console.log('📚 Reading database schema file...');
    const schemaPath = path.join(__dirname, 'database', 'schema.sql');
    const schemaSQL = fs.readFileSync(schemaPath, 'utf-8');

    // Split by semicolon to handle multiple statements
    const statements = schemaSQL.split(';').filter(stmt => stmt.trim());

    console.log(`✅ Found ${statements.length} SQL statements`);

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (!stmt) continue;

      try {
        console.log(`⏳ Executing statement ${i + 1}/${statements.length}...`);
        await query(stmt + ';');
      } catch (error) {
        // Some statements might already exist (tables, indexes), that's okay
        if (!error.message.includes('already exists') && 
            !error.message.includes('duplicate') &&
            !error.message.includes('NOTICE')) {
          console.warn(`⚠️  Warning on statement ${i + 1}: ${error.message}`);
        }
      }
    }

    console.log('✅ Schema initialization complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  }
}

initializeSchema();
