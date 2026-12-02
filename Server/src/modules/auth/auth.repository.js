import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Auth data-access layer for `users`, `user_sessions`, `email_verification_tokens`,
 * and `password_reset_tokens` (FR-AUTH-01..06, SRS §11).
 *
 * Security rule: All SQL queries MUST be parameterized and store only hashed tokens.
 */
export const authRepository = {
  async findUserByNormalizedEmail(email) {
    const sql = `
      SELECT id, name, email, password_hash, role, email_verified_at, account_status, timezone, created_at
      FROM users
      WHERE LOWER(email) = LOWER(?)
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [String(email).trim()]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createUser(_userData, _connection) {
    // TODO(phase-auth): Insert user (forcing role='STUDENT'), user_profile, and initial FREE subscription inside a transaction.
    throw ApiError.notImplemented('authRepository.createUser is awaiting implementation.');
  },

  async storeRefreshSession(_sessionData) {
    // TODO(phase-auth): Persist SHA-256 refresh token hash and device metadata in `user_sessions`.
    throw ApiError.notImplemented('authRepository.storeRefreshSession is awaiting implementation.');
  },

  async revokeRefreshSession(_sessionId, _userId) {
    // TODO(phase-auth): Mark session revoked_at = UTC_TIMESTAMP() scoped strictly to userId.
    throw ApiError.notImplemented('authRepository.revokeRefreshSession is awaiting implementation.');
  },

  async listActiveSessions(_userId) {
    // TODO(phase-auth): Return non-revoked, non-expired sessions for `GET /api/v1/auth/sessions`.
    throw ApiError.notImplemented('authRepository.listActiveSessions is awaiting implementation.');
  },

  async saveEmailVerificationToken(_userId, _tokenHash, _expiresAt) {
    throw ApiError.notImplemented('authRepository.saveEmailVerificationToken is awaiting implementation.');
  },

  async savePasswordResetToken(_userId, _tokenHash, _expiresAt) {
    throw ApiError.notImplemented('authRepository.savePasswordResetToken is awaiting implementation.');
  },

  async updatePasswordHash(_userId, _passwordHash) {
    throw ApiError.notImplemented('authRepository.updatePasswordHash is awaiting implementation.');
  },
};

export default authRepository;
