import { ApiError } from '../../utils/ApiError.js';
import { authRepository } from './auth.repository.js';

/**
 * Authentication business service (FR-AUTH-01..07, SRS §15).
 *
 * Responsibilities:
 * - Registration with role hardcoded to STUDENT (never trusting client role)
 * - Adaptive bcrypt password hashing and credential verification
 * - Short-lived JWT access token + rotating refresh token session management
 * - Single-use expiring email verification & password reset token workflows
 * - Active session inspection and revocation
 */
export const authService = {
  repository: authRepository,

  async register(_payload) {
    // TODO(phase-auth): Enforce duplicate-email check, bcrypt hash, create user/profile/FREE subscription,
    // generate single-use verification token, and trigger welcomeEmail via emailProvider.
    throw ApiError.notImplemented('Registration workflow (POST /api/v1/auth/register) is awaiting implementation.');
  },

  async login(_payload, _requestContext) {
    // TODO(phase-auth): Verify credentials, check account_status, sign access + refresh tokens,
    // persist hashed refresh session, and return explicit boolean `onboardingCompleted`.
    throw ApiError.notImplemented('Login workflow (POST /api/v1/auth/login) is awaiting implementation.');
  },

  async refreshSession(_refreshToken, _requestContext) {
    throw ApiError.notImplemented('Token refresh workflow (POST /api/v1/auth/refresh) is awaiting implementation.');
  },

  async logout(_userId, _sessionId) {
    throw ApiError.notImplemented('Logout workflow (POST /api/v1/auth/logout) is awaiting implementation.');
  },

  async forgotPassword(_email) {
    throw ApiError.notImplemented('Password recovery request (POST /api/v1/auth/forgot-password) is awaiting implementation.');
  },

  async verifyResetToken(_token) {
    throw ApiError.notImplemented('Reset token verification (POST /api/v1/auth/reset-password/verify) is awaiting implementation.');
  },

  async resetPassword(_payload) {
    throw ApiError.notImplemented('Password reset workflow (POST /api/v1/auth/reset-password) is awaiting implementation.');
  },

  async verifyEmail(_token) {
    throw ApiError.notImplemented('Email verification workflow (POST /api/v1/auth/verify-email) is awaiting implementation.');
  },

  async resendVerification(_email) {
    throw ApiError.notImplemented('Verification resend workflow (POST /api/v1/auth/resend-verification) is awaiting implementation.');
  },

  async changePassword(_userId, _payload) {
    throw ApiError.notImplemented('Change password workflow (POST /api/v1/auth/change-password) is awaiting implementation.');
  },

  async listSessions(_userId, _currentSessionId) {
    throw ApiError.notImplemented('Active sessions listing (GET /api/v1/auth/sessions) is awaiting implementation.');
  },

  async revokeSession(_userId, _sessionId) {
    throw ApiError.notImplemented('Session revocation (DELETE /api/v1/auth/sessions/:id) is awaiting implementation.');
  },

  async revokeOtherSessions(_userId, _currentSessionId) {
    throw ApiError.notImplemented('Revoke other sessions (POST /api/v1/auth/sessions/revoke-others) is awaiting implementation.');
  },
};

export default authService;
