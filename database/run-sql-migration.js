const fs = require('fs');
const path = require('path');
const { query } = require('../backend/config/database');

async function runMigration() {
  try {
    console.log('🔄 Running SQL migration: migration_2024_complete_features.sql\n');
    
    // Read the SQL file
    const sqlFile = path.join(__dirname, 'migration_2024_complete_features.sql');
    const sql = fs.readFileSync(sqlFile, 'utf8');
    
    // Split by semicolon and execute each statement
    const statements = sql
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
    
    console.log(`Found ${statements.length} SQL statements to execute\n`);
    
    let successCount = 0;
    let errorCount = 0;
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i] + ';';
      console.log(`[${i + 1}/${statements.length}] Executing statement...`);
      try {
        await query(stmt);
        console.log(`✅ Statement ${i + 1} completed\n`);
        successCount++;
      } catch (err) {
        if (err.message.includes('already exists')) {
          console.log(`ℹ️  Statement ${i + 1} (already exists, skipping)\n`);
        } else {
          console.error(`❌ Error in statement ${i + 1}:`, err.message);
          errorCount++;
        }
      }
    }
    
    console.log(`\n🎉 SQL migration completed!`);
    console.log(`✅ Successful: ${successCount}`);
    console.log(`⚠️  Errors/Skipped: ${errorCount}`);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
}

runMigration();
