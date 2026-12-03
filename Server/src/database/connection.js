import mysql from 'mysql2/promise';
import { databaseConfig } from '../config/database.js';
import { logger } from '../utils/logger.js';

/**
 * Centralized MySQL runtime connection pool manager (SRS §5, §11, NFR-REL-01).
 *
 * Uses lazy pool initialization so importing this module during static checks
 * or isolated unit tests never initiates an unintended live network connection.
 * All repositories MUST use parameterized queries (`?` placeholders) through
 * this module and never concatenate untrusted user input into SQL strings.
 */
let pool = null;

/**
 * Returns the singleton MySQL promise pool, creating it on first use.
 * @returns {import('mysql2/promise').Pool}
 */
export function getPool() {
  if (!pool) {
    pool = mysql.createPool(databaseConfig);
  }
  return pool;
}

/**
 * Executes a parameterized SQL statement against the shared connection pool.
 * @param {string} sql
 * @param {unknown[]} [params]
 * @returns {Promise<[unknown, unknown]>}
 */
export async function executeQuery(sql, params = []) {
  return getPool().execute(sql, params);
}

/**
 * Executes a callback inside an atomic MySQL transaction (`BEGIN` / `COMMIT` / `ROLLBACK`).
 * Required for multi-step plan persistence, payment transitions, and subscription updates (NFR-REL-01).
 *
 * @template T
 * @param {(connection: import('mysql2/promise').PoolConnection) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function withTransaction(callback) {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Verifies live database connectivity for readiness/health checks (SRS §18).
 * @returns {Promise<{ connected: boolean, latencyMs: number, error?: string }>}
 */
export async function checkDatabaseHealth() {
  const startedAt = Date.now();
  try {
    await getPool().query('SELECT 1 AS ok');
    return {
      connected: true,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    logger.warn('MySQL health check failed', {
      code: error?.code || 'DB_UNREACHABLE',
      message: error?.message || 'Unable to connect to MySQL',
    });
    return {
      connected: false,
      latencyMs: Date.now() - startedAt,
      error: error?.code || 'DB_UNREACHABLE',
    };
  }
}

/**
 * Verifies live database connectivity for startup checks or diagnostics without revealing credentials.
 * @returns {Promise<{ connected: boolean, latencyMs: number, host: string, port: number, database: string, error?: string }>}
 */
export async function verifyDatabaseConnection() {
  const health = await checkDatabaseHealth();
  return {
    ...health,
    host: databaseConfig.host,
    port: databaseConfig.port,
    database: databaseConfig.database,
  };
}

/**
 * Gracefully drains and closes the MySQL connection pool during shutdown.
 * @returns {Promise<void>}
 */
export async function closePool() {
  if (pool) {
    const activePool = pool;
    pool = null;
    await activePool.end();
  }
}

export default {
  getPool,
  executeQuery,
  withTransaction,
  checkDatabaseHealth,
  verifyDatabaseConnection,
  closePool,
};
