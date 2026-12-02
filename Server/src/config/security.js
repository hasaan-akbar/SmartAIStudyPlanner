import { env } from './environment.js';

/**
 * Centralized security policy configuration (SRS §15, NFR-SEC-01..03, FR-AUTH-07).
 */
export const securityConfig = Object.freeze({
  bcryptRounds: 12,
  jwt: Object.freeze({
    accessSecret: env.jwt.accessSecret,
    refreshSecret: env.jwt.refreshSecret,
    accessExpiresIn: env.jwt.accessExpiresIn,
    refreshExpiresIn: env.jwt.refreshExpiresIn,
  }),
  refreshCookie: Object.freeze({
    name: 'sasp_refresh_token',
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAgeMs: 7 * 24 * 60 * 60 * 1000,
  }),
  rateLimit: Object.freeze({
    globalWindowMs: 15 * 60 * 1000,
    globalMaxRequests: 300,
    authWindowMs: 15 * 60 * 1000,
    authMaxRequests: 15,
    aiWindowMs: 60 * 1000,
    aiMaxRequests: 10,
  }),
  tokenTtlMinutes: Object.freeze({
    emailVerification: 60 * 24,
    passwordReset: 30,
  }),
  requestBodyLimit: '1mb',
});

export default securityConfig;
