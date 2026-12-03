import { env } from './environment.js';

/**
 * MySQL connection pool configuration (SRS §5, §11, BR-02).
 * Enforces UTF-8mb4 encoding and UTC ('Z') timezone alignment across queries.
 */
export const databaseConfig = Object.freeze({
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  user: env.db.user,
  password: env.db.password,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  connectTimeout: env.db.connectTimeoutMs,
  enableKeepAlive: true,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: env.db.timezone,
  decimalNumbers: true,
  multipleStatements: false,
});

export default databaseConfig;
