// ============================================================
// backend/db.js
// Database connection setup using MySQL2 + connection pooling
// ============================================================

const mysql = require('mysql2/promise');

// Create a connection pool (more efficient than single connections)
// Pool automatically manages multiple concurrent DB requests
const pool = mysql.createPool({
    host:               process.env.DB_HOST     || 'localhost',
    user:               process.env.DB_USER     || 'root',
    password:           process.env.DB_PASSWORD || '',          // your MySQL password
    database:           process.env.DB_NAME     || 'library_db',
    waitForConnections: true,
    connectionLimit:    10,   // max 10 simultaneous connections
    queueLimit:         0     // unlimited queue
});

// ============================================================
// Test the connection on startup
// ============================================================
async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('✅ MySQL database connected successfully.');
        connection.release(); // always release back to pool
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        process.exit(1); // stop server if DB is unreachable
    }
}

testConnection();

// Export the pool so other files can query the database
module.exports = pool;