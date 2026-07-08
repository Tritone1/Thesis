const { pool } = require('../backend/config/database');

(async () => {
  try {
    const res = await pool.query('SELECT NOW()');
    console.log('Database connected, server time:', res.rows[0]);
    process.exit(0);
  } catch (err) {
    console.error('Failed to connect to database:', err.message);
    process.exit(1);
  }
})();