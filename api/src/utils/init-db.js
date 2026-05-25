const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function initDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    // Test connection
    await pool.query('SELECT 1');
    console.log('📦 Database connected');

    // Check if tables exist
    const result = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'tenants'
      )
    `);

    if (!result.rows[0].exists) {
      console.log('🔨 Running schema initialization...');

      // Read and execute schema
      const schemaPath = path.join(__dirname, '../../architecture/schema.sql');
      const schema = fs.readFileSync(schemaPath, 'utf-8');
      
      await pool.query(schema);
      console.log('✅ Schema initialized successfully');
    } else {
      console.log('✅ Schema already exists, skipping init');
    }

    return pool;
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
    // Don't exit — let the app start so health checks can report issues
    return pool;
  }
}

module.exports = { initDatabase };
