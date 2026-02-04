const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'meet_room_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

pool.on('error', (err) => {
  console.error('[DATABASE] Unexpected error on idle client:', err);
  console.error('[DATABASE] Error code:', err.code);
  console.error('[DATABASE] Error message:', err.message);
  // Don't exit - log the error and let the server continue
  // The pool will handle reconnection automatically
});

module.exports = pool;
