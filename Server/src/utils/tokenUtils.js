import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

/**
 * JWT access/refresh token signing, verification, and opaque single-use token hashing
 * utilities (FR-AUTH-04, FR-AUTH-05, FR-AUTH-06, SRS §15).
 *
 * All secrets are passed explicitly from centralized configuration—never hardcoded.
 */

/**
 * Signs a short-lived JWT access token.
 * @param {object} payload
 * @param {string} secret
 * @param {string} [expiresIn]
 * @returns {string}
 */
export function signAccessToken(payload, secret, expiresIn = '15m') {
  if (!secret) {
    throw new Error('JWT access secret is not configured.');
  }
  return jwt.sign(payload, secret, { expiresIn });
}

/**
 * Verifies a JWT access token.
 * @param {string} token
 * @param {string} secret
 * @returns {object}
 */
export function verifyAccessToken(token, secret) {
  if (!secret) {
    throw new Error('JWT access secret is not configured.');
  }
  return jwt.verify(token, secret);
}

/**
 * Signs a JWT refresh token with a unique token identifier (`jti`).
 * @param {object} payload
 * @param {string} secret
 * @param {string} [expiresIn]
 * @returns {{ token: string, jti: string }}
 */
export function signRefreshToken(payload, secret, expiresIn = '7d') {
  if (!secret) {
    throw new Error('JWT refresh secret is not configured.');
  }
  const jti = crypto.randomUUID();
  const token = jwt.sign({ ...payload, jti }, secret, { expiresIn });
  return { token, jti };
}

/**
 * Verifies a JWT refresh token.
 * @param {string} token
 * @param {string} secret
 * @returns {object}
 */
export function verifyRefreshToken(token, secret) {
  if (!secret) {
    throw new Error('JWT refresh secret is not configured.');
  }
  return jwt.verify(token, secret);
}

/**
 * Generates a cryptographically random opaque single-use token (e.g., email verification / password reset)
 * along with its SHA-256 hash for safe database persistence (SRS §11.1).
 * @param {number} [byteLength]
 * @returns {{ rawToken: string, tokenHash: string }}
 */
export function generateOpaqueToken(byteLength = 32) {
  const rawToken = crypto.randomBytes(byteLength).toString('hex');
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

/**
 * Computes a deterministic SHA-256 hex digest for storing tokens safely in MySQL.
 * @param {string} rawToken
 * @returns {string}
 */
export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

/**
 * Constant-time string comparison for webhook signatures and token digests.
 * @param {string} expected
 * @param {string} actual
 * @returns {boolean}
 */
export function timingSafeCompare(expected, actual) {
  if (typeof expected !== 'string' || typeof actual !== 'string') {
    return false;
  }
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const actualBuffer = Buffer.from(actual, 'utf8');
  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

export default {
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  generateOpaqueToken,
  hashToken,
  timingSafeCompare,
};
