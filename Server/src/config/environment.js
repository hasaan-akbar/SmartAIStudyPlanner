import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENV_PATH = path.resolve(__dirname, '../../.env');

// Load Server/.env regardless of working directory without failing when absent.
dotenv.config({ path: SERVER_ENV_PATH, quiet: true });

const ALLOWED_NODE_ENVS = Object.freeze(['development', 'test', 'staging', 'production']);

/**
 * Parses an integer environment variable with a safe numeric fallback.
 * @param {string | undefined} raw
 * @param {number} fallback
 * @returns {number}
 */
function parseIntEnv(raw, fallback) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const parsed = Number.parseInt(String(raw), 10);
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
 * Checks whether a configured secret/value is missing or still using a template placeholder.
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlaceholderOrEmpty(value) {
  if (value === undefined || value === null) return true;
  const trimmed = String(value).trim();
  return (
    trimmed.length === 0 ||
    trimmed.startsWith('replace_with_') ||
    trimmed.startsWith('your_')
  );
}

/**
 * Builds a typed, immutable configuration object from an environment dictionary.
 * @param {Record<string, string | undefined>} [rawEnv]
 */
export function buildEnvironment(rawEnv = process.env) {
  const nodeEnv = rawEnv.NODE_ENV || 'development';

  return Object.freeze({
    nodeEnv,
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
    port: parseIntEnv(rawEnv.PORT, 5000),
    apiPrefix: rawEnv.API_PREFIX || '/api/v1',
    appClientUrl: rawEnv.APP_CLIENT_URL || 'http://localhost:5173',
    trustProxy: parseBoolEnv(rawEnv.TRUST_PROXY, false),

    db: Object.freeze({
      host: rawEnv.DB_HOST || 'localhost',
      port: parseIntEnv(rawEnv.DB_PORT, 3306),
      name: rawEnv.DB_NAME || 'smart_ai_study_planner_v2',
      user: rawEnv.DB_USER || '',
      password: rawEnv.DB_PASSWORD || '',
      connectionLimit: parseIntEnv(rawEnv.DB_POOL_LIMIT, 10),
      connectTimeoutMs: parseIntEnv(rawEnv.DB_CONNECT_TIMEOUT_MS, 5000),
      timezone: rawEnv.DB_TIMEZONE || 'Z',
      verifyOnStart: parseBoolEnv(rawEnv.DB_VERIFY_ON_START, false),
    }),

    jwt: Object.freeze({
      accessSecret: rawEnv.JWT_SECRET || '',
      refreshSecret: rawEnv.JWT_REFRESH_SECRET || '',
      accessExpiresIn: rawEnv.JWT_ACCESS_EXPIRES_IN || '15m',
      refreshExpiresIn: rawEnv.JWT_REFRESH_EXPIRES_IN || '7d',
    }),

    cors: Object.freeze({
      origins: parseListEnv(rawEnv.CORS_ORIGIN, ['http://localhost:5173']),
    }),

    ai: Object.freeze({
      provider: rawEnv.AI_PROVIDER || 'unconfigured',
      apiKey: rawEnv.AI_PROVIDER_API_KEY || '',
      model: rawEnv.AI_MODEL || '',
      timeoutMs: parseIntEnv(rawEnv.AI_TIMEOUT_MS, 25000),
      maxRetries: parseIntEnv(rawEnv.AI_MAX_RETRIES, 1),
      monthlyBudgetLimit: Number(rawEnv.AI_MONTHLY_BUDGET_LIMIT || 0),
    }),

    email: Object.freeze({
      // Resend API configuration
      resendApiKey: rawEnv.RESEND_API_KEY || '',
      resendFromEmail:
        rawEnv.RESEND_FROM_EMAIL || 'onboarding@resend.dev',

      // Existing configuration (keep for now)
      smtpHost: rawEnv.EMAIL_SMTP_HOST || '',
      smtpPort: parseIntEnv(rawEnv.EMAIL_SMTP_PORT, 587),
      smtpUser: rawEnv.EMAIL_SMTP_USER || '',
      smtpPassword: rawEnv.EMAIL_SMTP_PASSWORD || '',
      fromAddress: rawEnv.EMAIL_FROM_ADDRESS || 'no-reply@example.com',
      fromName: rawEnv.EMAIL_FROM_NAME || 'Smart AI Study Planner',
    }),

    payment: Object.freeze({
      provider: rawEnv.PAYMENT_PROVIDER || 'unconfigured',
      secretKey: rawEnv.PAYMENT_PROVIDER_SECRET_KEY || '',
      webhookSecret: rawEnv.PAYMENT_WEBHOOK_SECRET || '',
    }),

    logging: Object.freeze({
      level: rawEnv.LOG_LEVEL || 'info',
    }),

    jobs: Object.freeze({
      enabled: parseBoolEnv(rawEnv.ENABLE_BACKGROUND_JOBS, false),
    }),
  });
}

/**
 * Centralized runtime environment configuration (NFR-PORT-01).
 * Never hardcodes production credentials, secrets, or API keys.
 */
export const env = buildEnvironment(process.env);

/**
 * Validates environment configuration structure and required runtime secrets
 * without ever leaking credential values in error or warning output.
 *
 * @param {{ rawEnv?: Record<string, string | undefined>, requireRuntimeSecrets?: boolean }} [options]
 * @returns {{ valid: boolean, missing: string[], errors: string[], warnings: string[] }}
 */
export function validateEnvironment({
  rawEnv = process.env,
  requireRuntimeSecrets,
} = {}) {
  const candidate = rawEnv === process.env ? env : buildEnvironment(rawEnv);
  const enforceSecrets =
    requireRuntimeSecrets !== undefined ? Boolean(requireRuntimeSecrets) : candidate.isProduction;

  const missing = [];
  const errors = [];
  const warnings = [];

  if (!ALLOWED_NODE_ENVS.includes(candidate.nodeEnv)) {
    errors.push(`NODE_ENV must be one of: ${ALLOWED_NODE_ENVS.join(', ')}.`);
  }

  const rawPort = rawEnv.PORT;
  if (rawPort !== undefined && String(rawPort).trim() !== '') {
    const parsedPort = Number(rawPort);
    const minPort = candidate.isTest ? 0 : 1;
    if (!Number.isInteger(parsedPort) || parsedPort < minPort || parsedPort > 65535) {
      errors.push(`PORT must be an integer between ${minPort} and 65535.`);
    }
  }

  const rawDbPort = rawEnv.DB_PORT;
  if (rawDbPort !== undefined && String(rawDbPort).trim() !== '') {
    const parsedDbPort = Number(rawDbPort);
    if (!Number.isInteger(parsedDbPort) || parsedDbPort < 1 || parsedDbPort > 65535) {
      errors.push('DB_PORT must be an integer between 1 and 65535.');
    }
  }

  if (!Number.isInteger(candidate.db.connectionLimit) || candidate.db.connectionLimit < 1 || candidate.db.connectionLimit > 100) {
    errors.push('DB_POOL_LIMIT must be an integer between 1 and 100.');
  }

  if (!candidate.apiPrefix.startsWith('/')) {
    errors.push("API_PREFIX must start with '/'.");
  }

  if (candidate.cors.origins.includes('*')) {
    errors.push("CORS_ORIGIN must not contain wildcard '*' when credentials are enabled.");
  }

  const requiredSecrets = [
    ['DB_HOST', candidate.db.host],
    ['DB_NAME', candidate.db.name],
    ['DB_USER', candidate.db.user],
    ['JWT_SECRET', candidate.jwt.accessSecret],
    ['JWT_REFRESH_SECRET', candidate.jwt.refreshSecret],
  ];

  for (const [key, value] of requiredSecrets) {
    if (isPlaceholderOrEmpty(value)) {
      if (enforceSecrets) {
        missing.push(key);
        errors.push(`Required environment variable '${key}' is missing or still uses a placeholder value.`);
      } else {
        warnings.push(`${key} is not configured with a live runtime value.`);
      }
    }
  }

  return {
    valid: missing.length === 0 && errors.length === 0,
    missing,
    errors,
    warnings,
  };
}

export default env;
