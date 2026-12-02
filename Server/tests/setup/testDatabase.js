import mysql from 'mysql2/promise';
import { databaseConfig } from '../../src/config/database.js';

/**
 * Isolated MySQL test database helper for integration and API test suites (SRS §17).
 *
 * Safety guard: Refuses to connect or reset any database whose name does not
 * include `_test` (or `test`) so developer/production databases are never touched.
 */
export function getTestDatabaseConfig() {
  const testDbName = process.env.TEST_DB_NAME || `${databaseConfig.database}_test`;

  return Object.freeze({
    ...databaseConfig,
    host: process.env.TEST_DB_HOST || databaseConfig.host,
    port: Number.parseInt(process.env.TEST_DB_PORT || String(databaseConfig.port), 10),
    database: testDbName,
    user: process.env.TEST_DB_USER || databaseConfig.user,
    password: process.env.TEST_DB_PASSWORD || databaseConfig.password,
  });
}

/**
 * Verifies the configured database name is explicitly marked as a test database.
 * @param {string} dbName
 */
export function assertSafeTestDatabaseName(dbName) {
  if (!/test/i.test(String(dbName || ''))) {
    throw new Error(
      `Refusing to run test database operations against '${dbName}'. Database name must contain 'test'.`
    );
  }
}

let testPool = null;

export function getTestPool() {
  if (!testPool) {
    const config = getTestDatabaseConfig();
    assertSafeTestDatabaseName(config.database);
    testPool = mysql.createPool(config);
  }
  return testPool;
}

export async function closeTestPool() {
  if (testPool) {
    const active = testPool;
    testPool = null;
    await active.end();
  }
}

export default {
  getTestDatabaseConfig,
  assertSafeTestDatabaseName,
  getTestPool,
  closeTestPool,
};
