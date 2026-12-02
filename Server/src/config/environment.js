import dotenv from 'dotenv';

dotenv.config();

/**
 * Parses an integer environment variable with a safe numeric fallback.
 * @param {string | undefined} raw
 * @param {number} fallback
 * @returns {number}
 */
function parseIntEnv(raw, fallback) {
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Parses a boolean environment variable.
 * @param {string | undefined} raw
 * @param {boolean} fallback
 * @returns {boolean}
 */
function parseBoolEnv(raw, fallback = false) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const normalized = String(raw).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

/**
 * Parses a comma-separated list environment variable.
 * @param {string | undefined} raw
 * @param {string[]} fallback
 * @returns {string[]}
 */
function parseListEnv(raw, fallback = []) {
  if (!raw || typeof raw !== 'string') return fallback;
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * Centralized environment configuration (NFR-PORT-01).
 * Never hardcodes production credentials, secrets, or API keys.
 */
export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  isTest: (process.env.NODE_ENV || 'development') === 'test',
  port: parseIntEnv(process.env.PORT, 5000),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  appClientUrl: process.env.APP_CLIENT_URL || 'http://localhost:5173',
  trustProxy: parseBoolEnv(process.env.TRUST_PROXY, false),

  db: Object.freeze({
    host: process.env.DB_HOST || 'localhost',
    port: parseIntEnv(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'smart_ai_study_planner',
    user: process.env.DB_USER || '',
    password: process.env.DB_PASSWORD || '',
    connectionLimit: parseIntEnv(process.env.DB_POOL_LIMIT, 10),
    timezone: process.env.DB_TIMEZONE || 'Z',
  }),

  jwt: Object.freeze({
    accessSecret: process.env.JWT_SECRET || '',
    refreshSecret: process.env.JWT_REFRESH_SECRET || '',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  }),

  cors: Object.freeze({
    origins: parseListEnv(process.env.CORS_ORIGIN, ['http://localhost:5173']),
  }),

  ai: Object.freeze({
    provider: process.env.AI_PROVIDER || 'unconfigured',
    apiKey: process.env.AI_PROVIDER_API_KEY || '',
    model: process.env.AI_MODEL || '',
    timeoutMs: parseIntEnv(process.env.AI_TIMEOUT_MS, 25000),
    maxRetries: parseIntEnv(process.env.AI_MAX_RETRIES, 1),
    monthlyBudgetLimit: Number(process.env.AI_MONTHLY_BUDGET_LIMIT || 0),
  }),

  email: Object.freeze({
    smtpHost: process.env.EMAIL_SMTP_HOST || '',
    smtpPort: parseIntEnv(process.env.EMAIL_SMTP_PORT, 587),
    smtpUser: process.env.EMAIL_SMTP_USER || '',
    smtpPassword: process.env.EMAIL_SMTP_PASSWORD || '',
    fromAddress: process.env.EMAIL_FROM_ADDRESS || 'no-reply@example.com',
    fromName: process.env.EMAIL_FROM_NAME || 'Smart AI Study Planner',
  }),

  payment: Object.freeze({
    provider: process.env.PAYMENT_PROVIDER || 'unconfigured',
    secretKey: process.env.PAYMENT_PROVIDER_SECRET_KEY || '',
    webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || '',
  }),

  logging: Object.freeze({
    level: process.env.LOG_LEVEL || 'info',
  }),

  jobs: Object.freeze({
    enabled: parseBoolEnv(process.env.ENABLE_BACKGROUND_JOBS, false),
  }),
});

/**
 * Validates required environment variables without leaking their values.
 * @param {{ requireRuntimeSecrets?: boolean }} [options]
 * @returns {{ valid: boolean, missing: string[], warnings: string[] }}
 */
export function validateEnvironment({ requireRuntimeSecrets = env.isProduction } = {}) {
  const missing = [];
  const warnings = [];

  const requiredInProd = [
    ['DB_HOST', env.db.host],
    ['DB_NAME', env.db.name],
    ['DB_USER', env.db.user],
    ['JWT_SECRET', env.jwt.accessSecret],
    ['JWT_REFRESH_SECRET', env.jwt.refreshSecret],
  ];

  for (const [key, value] of requiredInProd) {
    if (!value || String(value).startsWith('replace_with_') || String(value).startsWith('your_')) {
      if (requireRuntimeSecrets) {
        missing.push(key);
      } else {
        warnings.push(`${key} is not configured with a live runtime value.`);
      }
    }
  }

  return {
    valid: missing.length === 0,
    missing,
    warnings,
  };
}

export default env;
