const mysql = require('mysql2/promise');
require('dotenv').config();

/**
 * Relational database connection pool configured with mysql2/promise.
 * Uses prepared statements (execute) to enforce strict parameterized queries.
 */
function createDatabasePool(overrides = {}) {
  return mysql.createPool({
    host: overrides.host || process.env.DB_HOST || 'localhost',
    port: Number(overrides.port || process.env.DB_PORT || 3306),
    user: overrides.user || process.env.DB_USER || 'root',
    password: overrides.password ?? process.env.DB_PASSWORD ?? '',
    database: overrides.database || process.env.DB_NAME || 'billing_ecosystem',
    waitForConnections: true,
    connectionLimit: Number(overrides.connectionLimit || process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0,
    decimalNumbers: true,
  });
}

const defaultPool = createDatabasePool();

/**
 * Executes a parameterized SQL statement using prepared statements.
 * @param {string} sql - Parameterized SQL with `?` placeholders only.
 * @param {Array<unknown>} params - Bound parameter values.
 * @param {import('mysql2/promise').Pool} [pool=defaultPool]
 */
async function executeQuery(sql, params = [], pool = defaultPool) {
  if (!Array.isArray(params)) {
    throw new TypeError('SQL parameters must be passed as an array for parameterized execution.');
  }
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Runs a callback inside an ACID database transaction.
 * Automatically commits on success and rolls back on any error.
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} work
 * @param {import('mysql2/promise').Pool} [pool=defaultPool]
 * @returns {Promise<T>}
 */
async function withTransaction(work, pool = defaultPool) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  defaultPool,
  createDatabasePool,
  executeQuery,
  withTransaction,
};
