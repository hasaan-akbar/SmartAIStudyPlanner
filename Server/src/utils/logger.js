/**
 * Centralized structured JSON logger with automatic secret redaction (NFR-OBS-01, SRS §18).
 * Never emits plaintext passwords, JWTs, API keys, or payment credentials.
 */
const LOG_LEVELS = Object.freeze({
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
});

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|authorization|cookie|api[-_]?key|credit[-_]?card|cvv|card[-_]?number/i;

/**
 * Recursively clones and redacts sensitive fields from log metadata.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function redactSensitiveData(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }

  if (typeof value === 'object') {
    const sanitized = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = redactSensitiveData(val, depth + 1);
      }
    }
    return sanitized;
  }

  return value;
}

function getCurrentLevelValue() {
  const configured = String(process.env.LOG_LEVEL || 'info').toLowerCase();
  return Object.prototype.hasOwnProperty.call(LOG_LEVELS, configured)
    ? LOG_LEVELS[configured]
    : LOG_LEVELS.info;
}

function writeLog(level, message, meta = {}) {
  if (LOG_LEVELS[level] > getCurrentLevelValue()) {
    return;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta && Object.keys(meta).length > 0 ? { meta: redactSensitiveData(meta) } : {}),
  };

  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(`${serialized}\n`);
  } else {
    process.stdout.write(`${serialized}\n`);
  }
}

export const logger = Object.freeze({
  error(message, meta = {}) {
    writeLog('error', message, meta);
  },
  warn(message, meta = {}) {
    writeLog('warn', message, meta);
  },
  info(message, meta = {}) {
    writeLog('info', message, meta);
  },
  debug(message, meta = {}) {
    writeLog('debug', message, meta);
  },
  child(defaultMeta = {}) {
    const base = redactSensitiveData(defaultMeta);
    return Object.freeze({
      error: (message, meta = {}) => writeLog('error', message, { ...base, ...meta }),
      warn: (message, meta = {}) => writeLog('warn', message, { ...base, ...meta }),
      info: (message, meta = {}) => writeLog('info', message, { ...base, ...meta }),
      debug: (message, meta = {}) => writeLog('debug', message, { ...base, ...meta }),
    });
  },
});

export default logger;
