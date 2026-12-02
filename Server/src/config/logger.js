import { env } from './environment.js';

/**
 * Centralized logging policy configuration (NFR-OBS-01, SRS §18).
 */
export const loggerConfig = Object.freeze({
  level: env.logging.level,
  format: 'json',
  logHttpRequests: !env.isTest,
  redactedFields: Object.freeze([
    'password',
    'password_hash',
    'currentPassword',
    'newPassword',
    'token',
    'accessToken',
    'refreshToken',
    'authorization',
    'cookie',
    'apiKey',
    'secret',
    'webhookSecret',
  ]),
});

export default loggerConfig;
