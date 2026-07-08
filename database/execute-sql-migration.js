const fs = require('fs');
const path = require('path');
const { query } = require('../backend/config/database');

async function runMigration() {
  try {
    console.log('🔄 Running SQL migration: migration_2024_complete_features.sql\n');
    
    // Read the SQL file
    const sqlFile = path.join(__dirname, 'migration_2024_complete_features.sql');
    const sql = fs.readFileSync(sqlFile, 'utf8');
    
    // Split by semicolon but preserve statements properly
    const statements = [];
    let currentStatement = '';
    
    for (const char of sql) {
      currentStatement += char;
      if (char === ';') {
        const stmt = currentStatement.trim();
        if (stmt.length > 2 && !stmt.startsWith('--')) {
          statements.push(stmt);
        }
        currentStatement = '';
      }
    }
    
    console.log(`Found ${statements.length} SQL statements\n`);
    
    let successCount = 0;
    let skipCount = 0;
    let errorCount = 0;
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      try {
        console.log(`[${i + 1}/${statements.length}] Executing...`);
        await query(stmt);
        successCount++;
      } catch (err) {
        const msg = err.message.toLowerCase();
        if (msg.includes('already exists') || msg.includes('duplicate')) {
          console.log(`ℹ️  Skipped (already exists)`);
          skipCount++;
        } else if (msg.includes('column') && msg.includes('already exists')) {
          console.log(`ℹ️  Skipped (column already exists)`);
          skipCount++;
        } else {
          console.error(`❌ Error: ${err.message.substring(0, 80)}`);
          errorCount++;
        }
      }
    }
    
    console.log(`\n✅ Migration Summary:`);
    console.log(`   Successful: ${successCount}`);
    console.log(`   Skipped: ${skipCount}`);
    console.log(`   Errors: ${errorCount}`);
  } catch (err) {
    console.error('Failed to read migration file:', err.message);
    process.exit(1);
  }
}

runMigration();
