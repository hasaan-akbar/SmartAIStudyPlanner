import { env } from '../../config/environment.js';
import { securityConfig } from '../../config/security.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ACCOUNT_STATUSES, ROLES } from '../../constants/roles.js';
import { withTransaction } from '../../database/connection.js';
import { emailProvider as defaultEmailProvider } from '../../providers/email/emailProvider.js';
import { ApiError } from '../../utils/ApiError.js';
import { addDays, addMinutes, isPastDate } from '../../utils/dateUtils.js';
import { logger } from '../../utils/logger.js';
import { comparePassword, hashPassword } from '../../utils/passwordUtils.js';
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokenUtils.js';
import { AUTH_CONSTANTS } from './auth.constants.js';
import { authRepository as defaultAuthRepository } from './auth.repository.js';

// Precomputed dummy bcrypt hash (cost 12) used to equalize response timing on unknown emails
let cachedDummyHash = null;
async function getDummyBcryptHash() {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword('Timing-Mitigation-Placeholder-0!', securityConfig.bcryptRounds);
  }
  return cachedDummyHash;
}

/**
 * Formats a database user row into a safe, frontend-compatible public user object.
 * NEVER exposes `password_hash`, raw tokens, or internal secrets.
 * Always emits explicit boolean `onboardingCompleted` to avoid frontend `?? true` fallback traps.
 */
export function sanitizeAuthUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: String(row.role || ROLES.STUDENT).toUpperCase(),
    accountStatus: row.account_status || ACCOUNT_STATUSES.ACTIVE,
    emailVerified: Boolean(row.email_verified_at),
    email_verified_at: row.email_verified_at ?? null,
    onboardingCompleted: Boolean(row.onboarding_completed_at),
    onboarding_completed_at: row.onboarding_completed_at ?? null,
    timezone: row.timezone || 'UTC',
  };
}

function resolveJwtSecrets() {
  const accessSecret = securityConfig.jwt.accessSecret || process.env.JWT_SECRET || '';
  const refreshSecret = securityConfig.jwt.refreshSecret || process.env.JWT_REFRESH_SECRET || '';
  if (!accessSecret || !refreshSecret) {
    throw ApiError.serviceUnavailable(
      'Authentication token signing keys are not configured.',
      ERROR_CODES.SERVICE_UNAVAILABLE
    );
  }
  return {
    accessSecret,
    refreshSecret,
    accessExpiresIn: securityConfig.jwt.accessExpiresIn,
    refreshExpiresIn: securityConfig.jwt.refreshExpiresIn,
  };
}

function resolveRefreshExpiryDays(rememberMe) {
  return rememberMe ? 30 : 7;
}

function summarizeUserAgent(rawUserAgent = '') {
  const ua = String(rawUserAgent || '');
  const lower = ua.toLowerCase();

  let deviceType = 'desktop';
  if (/ipad|tablet|playbook|silk/.test(lower)) {
    deviceType = 'tablet';
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone/.test(lower)) {
    deviceType = 'mobile';
  }

  let browser = 'Web Browser';
  if (lower.includes('edg/')) browser = 'Microsoft Edge';
  else if (lower.includes('chrome/') && !lower.includes('chromium')) browser = 'Chrome';
  else if (lower.includes('firefox/')) browser = 'Firefox';
  else if (lower.includes('safari/') && !lower.includes('chrome/')) browser = 'Safari';

  let os = '';
  if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('mac os') || lower.includes('macintosh')) os = 'macOS';
  else if (lower.includes('iphone') || lower.includes('ipad')) os = 'iOS';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('linux')) os = 'Linux';

  return {
    deviceType,
    deviceLabel: os ? `${browser} on ${os}` : browser,
  };
}

/**
 * Factory creating the Authentication domain service with injectable dependencies
 * for clean unit/integration testability while defaulting to live MySQL & email adapters.
 */
export function createAuthService({
  repository = defaultAuthRepository,
  emailProvider = defaultEmailProvider,
  transactionRunner = withTransaction,
  getNow = () => new Date(),
  requireEmailVerificationOnLogin = () =>
    String(process.env.REQUIRE_EMAIL_VERIFICATION || 'false').toLowerCase() === 'true',
} = {}) {
  return {
    repository,

    /**
     * FR-AUTH-01, FR-AUTH-02, FR-AUTH-03, FR-AUTH-06:
     * Registers a new STUDENT account inside an atomic transaction and dispatches
     * a single-use expiring email verification link.
     */
    async register({ name, email, password }) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await repository.findUserByNormalizedEmail(normalizedEmail);
      if (existing) {
        throw ApiError.conflict(
          'An account with this email address already exists.',
          ERROR_CODES.EMAIL_ALREADY_EXISTS,
          { email: 'This email address is already registered.' }
        );
      }

      const passwordHash = await hashPassword(password, securityConfig.bcryptRounds);
      const { rawToken, tokenHash } = generateOpaqueToken(32);
      const expiresAt = addMinutes(getNow(), securityConfig.tokenTtlMinutes.emailVerification);

      let createdUser;
      try {
        createdUser = await transactionRunner(async (connection) => {
          const user = await repository.createUser(
            {
              name: String(name).trim(),
              email: normalizedEmail,
              passwordHash,
              timezone: 'UTC',
            },
            connection
          );

          await repository.saveEmailVerificationToken(
            { userId: user.id, tokenHash, expiresAt },
            connection
          );

          return user;
        });
      } catch (error) {
        if (error?.code === 'ER_DUP_ENTRY') {
          throw ApiError.conflict(
            'An account with this email address already exists.',
            ERROR_CODES.EMAIL_ALREADY_EXISTS,
            { email: 'This email address is already registered.' }
          );
        }
        throw error;
      }

      const verificationUrl = `${env.appClientUrl.replace(/\/$/, '')}/verify-email/${rawToken}`;
      try {
        await emailProvider.sendWelcomeEmail({
          to: normalizedEmail,
          name: createdUser.name,
          verificationUrl,
          expiresInHours: Math.round(securityConfig.tokenTtlMinutes.emailVerification / 60),
        });
      } catch (emailError) {
        // NFR-AVAIL-01: Do not roll back account creation if SMTP delivery is temporarily unavailable
        logger.warn('Welcome verification email delivery failed after registration', {
          userId: createdUser.id,
          error: emailError?.message || 'email_delivery_failed',
        });
      }

      return {
        user: sanitizeAuthUser(createdUser),
        requiresEmailVerification: true,
      };
    },

    /**
     * FR-AUTH-04: Authenticates a learner/user, creates a hashed refresh session,
     * and signs a short-lived access JWT.
     */
    async login({ email, password, rememberMe = false }, requestContext = {}) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const { accessSecret, refreshSecret, accessExpiresIn } = resolveJwtSecrets();

      const user = await repository.findUserByNormalizedEmail(normalizedEmail);
      const hashToCompare = user?.password_hash || (await getDummyBcryptHash());
      const passwordMatches = await comparePassword(password, hashToCompare);

      if (!user || !passwordMatches) {
        throw ApiError.unauthorized(
          'Invalid email or password.',
          ERROR_CODES.INVALID_CREDENTIALS
        );
      }

      if (user.account_status === ACCOUNT_STATUSES.SUSPENDED) {
        throw ApiError.forbidden(
          'Your account has been suspended. Please contact support for assistance.',
          ERROR_CODES.ACCOUNT_SUSPENDED
        );
      }

      if (
        user.account_status === ACCOUNT_STATUSES.DELETED ||
        user.account_status === ACCOUNT_STATUSES.DELETION_PENDING
      ) {
        throw ApiError.forbidden(
          'This account is no longer active.',
          ERROR_CODES.FORBIDDEN
        );
      }

      if (requireEmailVerificationOnLogin() && !user.email_verified_at) {
        throw ApiError.forbidden(
          'Please verify your email address before signing in.',
          ERROR_CODES.EMAIL_NOT_VERIFIED
        );
      }

      const refreshDays = resolveRefreshExpiryDays(rememberMe);
      const refreshTtlString = rememberMe ? '30d' : securityConfig.jwt.refreshExpiresIn;
      const refreshExpiresAt = addDays(getNow(), refreshDays);
      const { token: refreshToken } = signRefreshToken(
        { sub: user.id, role: user.role },
        refreshSecret,
        refreshTtlString
      );
      const refreshTokenHash = hashToken(refreshToken);

      const session = await repository.storeRefreshSession({
        userId: user.id,
        tokenHash: refreshTokenHash,
        userAgent: requestContext.userAgent || '',
        ipAddress: requestContext.ip || '',
        expiresAt: refreshExpiresAt,
      });

      const accessToken = signAccessToken(
        {
          sub: user.id,
          email: user.email,
          role: String(user.role || ROLES.STUDENT).toUpperCase(),
          accountStatus: user.account_status || ACCOUNT_STATUSES.ACTIVE,
          sid: session.id,
        },
        accessSecret,
        accessExpiresIn
      );

      return {
        user: sanitizeAuthUser(user),
        accessToken,
        refreshToken,
        rememberMe: Boolean(rememberMe),
        refreshMaxAgeMs: refreshDays * 24 * 60 * 60 * 1000,
        expiresIn: accessExpiresIn,
      };
    },

    /**
     * FR-AUTH-04 / SRS §15: Rotates a valid refresh token atomically and detects token reuse.
     */
    async refreshSession(rawRefreshToken, requestContext = {}) {
      if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
        throw ApiError.unauthorized(
          'Refresh session token is missing.',
          ERROR_CODES.SESSION_EXPIRED
        );
      }

      const { accessSecret, refreshSecret, accessExpiresIn, refreshExpiresIn } = resolveJwtSecrets();

      let decoded;
      try {
        decoded = verifyRefreshToken(rawRefreshToken, refreshSecret);
      } catch (error) {
        if (error?.name === 'TokenExpiredError') {
          throw ApiError.unauthorized(
            'Your session has expired. Please sign in again.',
            ERROR_CODES.SESSION_EXPIRED
          );
        }
        throw ApiError.unauthorized(
          'Invalid refresh session token.',
          ERROR_CODES.TOKEN_INVALID
        );
      }

      const tokenHash = hashToken(rawRefreshToken);
      const storedSession = await repository.findRefreshSessionByTokenHash(tokenHash);

      if (!storedSession) {
        throw ApiError.unauthorized(
          'Session is no longer valid. Please sign in again.',
          ERROR_CODES.SESSION_EXPIRED
        );
      }

      // Refresh-token reuse detection: revoke all sessions if a revoked token is replayed
      if (storedSession.revoked_at) {
        await repository.revokeAllSessionsForUser(storedSession.user_id);
        throw ApiError.unauthorized(
          'Session token has already been revoked. Please sign in again.',
          ERROR_CODES.SESSION_EXPIRED
        );
      }

      if (isPastDate(storedSession.expires_at, getNow())) {
        throw ApiError.unauthorized(
          'Your session has expired. Please sign in again.',
          ERROR_CODES.SESSION_EXPIRED
        );
      }

      const user = await repository.findUserById(decoded.sub ?? storedSession.user_id);
      if (!user) {
        throw ApiError.unauthorized('Account not found.', ERROR_CODES.UNAUTHORIZED);
      }

      if (user.account_status === ACCOUNT_STATUSES.SUSPENDED) {
        throw ApiError.forbidden(
          'Your account has been suspended.',
          ERROR_CODES.ACCOUNT_SUSPENDED
        );
      }

      const nextExpiresAt = addDays(getNow(), 7);
      const { token: nextRefreshToken } = signRefreshToken(
        { sub: user.id, role: user.role },
        refreshSecret,
        refreshExpiresIn
      );
      const nextRefreshHash = hashToken(nextRefreshToken);

      const newSession = await transactionRunner(async (connection) => {
        await repository.revokeRefreshSession(storedSession.id, user.id, connection);
        return repository.storeRefreshSession(
          {
            userId: user.id,
            tokenHash: nextRefreshHash,
            userAgent: requestContext.userAgent || '',
            ipAddress: requestContext.ip || '',
            expiresAt: nextExpiresAt,
          },
          connection
        );
      });

      const accessToken = signAccessToken(
        {
          sub: user.id,
          email: user.email,
          role: String(user.role || ROLES.STUDENT).toUpperCase(),
          accountStatus: user.account_status || ACCOUNT_STATUSES.ACTIVE,
          sid: newSession.id,
        },
        accessSecret,
        accessExpiresIn
      );

      return {
        user: sanitizeAuthUser(user),
        accessToken,
        refreshToken: nextRefreshToken,
        refreshMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
        expiresIn: accessExpiresIn,
      };
    },

    /**
     * FR-AUTH-05: Revokes the active session credential on logout.
     */
    async logout({ userId = null, sessionId = null, refreshToken = null } = {}) {
      if (userId && sessionId) {
        await repository.revokeRefreshSession(sessionId, userId);
      }
      if (refreshToken && typeof refreshToken === 'string') {
        await repository.revokeRefreshSessionByTokenHash(hashToken(refreshToken));
      }
      return { loggedOut: true };
    },

    /**
     * FR-AUTH-06: Redeems a single-use expiring email verification token.
     */
    async verifyEmail(rawToken) {
      const tokenHash = hashToken(String(rawToken).trim());
      const record = await repository.findEmailVerificationTokenByHash(tokenHash);

      if (!record) {
        throw ApiError.unauthorized(
          'This verification link is invalid.',
          ERROR_CODES.TOKEN_INVALID
        );
      }

      if (record.used_at) {
        throw ApiError.unauthorized(
          'This verification link has already been used.',
          ERROR_CODES.TOKEN_USED
        );
      }

      if (isPastDate(record.expires_at, getNow())) {
        throw new ApiError(
          HTTP_STATUS.GONE,
          'This verification link has expired. Please request a new verification email.',
          { code: ERROR_CODES.TOKEN_EXPIRED }
        );
      }

      await transactionRunner(async (connection) => {
        const updated = await repository.markEmailVerificationTokenUsed(record.id, connection);
        if (!updated) {
          throw ApiError.unauthorized(
            'This verification link has already been used.',
            ERROR_CODES.TOKEN_USED
          );
        }
        await repository.markUserEmailVerified(record.user_id, connection);
      });

      return { verified: true };
    },

    /**
     * FR-AUTH-06: Re-issues a single-use email verification token without revealing
     * whether the email exists or is already verified (anti-enumeration).
     */
    async resendVerification(email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const user = await repository.findUserByNormalizedEmail(normalizedEmail);

      if (
        user &&
        !user.email_verified_at &&
        user.account_status !== ACCOUNT_STATUSES.SUSPENDED &&
        user.account_status !== ACCOUNT_STATUSES.DELETED
      ) {
        const { rawToken, tokenHash } = generateOpaqueToken(32);
        const expiresAt = addMinutes(getNow(), securityConfig.tokenTtlMinutes.emailVerification);

        await transactionRunner(async (connection) => {
          await repository.invalidateUnusedEmailVerificationTokens(user.id, connection);
          await repository.saveEmailVerificationToken(
            { userId: user.id, tokenHash, expiresAt },
            connection
          );
        });

        const verificationUrl = `${env.appClientUrl.replace(/\/$/, '')}/verify-email/${rawToken}`;
        try {
          await emailProvider.sendWelcomeEmail({
            to: normalizedEmail,
            name: user.name,
            verificationUrl,
            expiresInHours: Math.round(securityConfig.tokenTtlMinutes.emailVerification / 60),
          });
        } catch (emailError) {
          logger.warn('Resend verification email dispatch failed', {
            userId: user.id,
            error: emailError?.message || 'email_delivery_failed',
          });
        }
      }

      return {
        email: normalizedEmail,
        retryAfterSeconds: AUTH_CONSTANTS.VERIFICATION_RESEND_COOLDOWN_SECONDS,
      };
    },

    /**
     * FR-AUTH-06: Initiates password reset using an expiring single-use hashed token.
     * Always returns an identical generic response to prevent account enumeration.
     */
    async forgotPassword(email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const user = await repository.findUserByNormalizedEmail(normalizedEmail);

      if (
        user &&
        user.account_status !== ACCOUNT_STATUSES.SUSPENDED &&
        user.account_status !== ACCOUNT_STATUSES.DELETED
      ) {
        const { rawToken, tokenHash } = generateOpaqueToken(32);
        const expiresAt = addMinutes(getNow(), securityConfig.tokenTtlMinutes.passwordReset);

        await transactionRunner(async (connection) => {
          await repository.invalidateUnusedPasswordResetTokens(user.id, connection);
          await repository.savePasswordResetToken(
            { userId: user.id, tokenHash, expiresAt },
            connection
          );
        });

        const resetUrl = `${env.appClientUrl.replace(/\/$/, '')}/reset-password/${rawToken}`;
        try {
          await emailProvider.sendPasswordResetEmail({
            to: normalizedEmail,
            name: user.name,
            resetUrl,
            expiresInMinutes: securityConfig.tokenTtlMinutes.passwordReset,
          });
        } catch (emailError) {
          logger.warn('Password reset email dispatch failed', {
            userId: user.id,
            error: emailError?.message || 'email_delivery_failed',
          });
        }
      }

      return {
        email: normalizedEmail,
        retryAfterSeconds: AUTH_CONSTANTS.PASSWORD_RESET_COOLDOWN_SECONDS,
      };
    },

    /**
     * FR-AUTH-06: Verifies whether a password reset token is valid, unused, and unexpired.
     */
    async verifyResetToken(rawToken) {
      const tokenHash = hashToken(String(rawToken).trim());
      const record = await repository.findPasswordResetTokenByHash(tokenHash);

      if (!record) {
        throw ApiError.unauthorized(
          'This password reset link is invalid.',
          ERROR_CODES.TOKEN_INVALID
        );
      }

      if (record.used_at) {
        throw ApiError.unauthorized(
          'This password reset link has already been used.',
          ERROR_CODES.TOKEN_USED
        );
      }

      if (isPastDate(record.expires_at, getNow())) {
        throw new ApiError(
          HTTP_STATUS.GONE,
          'This password reset link has expired. Please request a fresh recovery link.',
          { code: ERROR_CODES.TOKEN_EXPIRED }
        );
      }

      return { valid: true };
    },

    /**
     * FR-AUTH-06: Resets password with a valid single-use token, hashes with bcryptjs,
     * marks token used, and revokes all active user sessions atomically.
     */
    async resetPassword({ token, password }) {
      const tokenHash = hashToken(String(token).trim());
      const record = await repository.findPasswordResetTokenByHash(tokenHash);

      if (!record) {
        throw ApiError.unauthorized(
          'This password reset link is invalid.',
          ERROR_CODES.TOKEN_INVALID
        );
      }

      if (record.used_at) {
        throw ApiError.unauthorized(
          'This password reset link has already been used.',
          ERROR_CODES.TOKEN_USED
        );
      }

      if (isPastDate(record.expires_at, getNow())) {
        throw new ApiError(
          HTTP_STATUS.GONE,
          'This password reset link has expired. Please request a fresh recovery link.',
          { code: ERROR_CODES.TOKEN_EXPIRED }
        );
      }

      const newPasswordHash = await hashPassword(password, securityConfig.bcryptRounds);

      await transactionRunner(async (connection) => {
        const consumed = await repository.markPasswordResetTokenUsed(record.id, connection);
        if (!consumed) {
          throw ApiError.unauthorized(
            'This password reset link has already been used.',
            ERROR_CODES.TOKEN_USED
          );
        }
        await repository.updatePasswordHash(record.user_id, newPasswordHash, connection);
        await repository.invalidateUnusedPasswordResetTokens(record.user_id, connection);
        await repository.revokeAllSessionsForUser(record.user_id, connection);
      });

      return { updated: true };
    },

    // --- Module 03: Account Security Operations (Password Change & Active Session Management) ---

    async changePassword(userId, payload, { currentSessionId = null, refreshToken = null } = {}) {
      const user = await repository.findUserById(userId);
      if (!user) {
        throw ApiError.unauthorized(
          'Authenticated user account could not be found.',
          ERROR_CODES.UNAUTHORIZED
        );
      }

      const currentPassword = payload.current_password ?? payload.currentPassword ?? '';
      const newPassword = payload.new_password ?? payload.newPassword ?? '';

      const matches = await comparePassword(currentPassword, user.password_hash);
      if (!matches) {
        throw ApiError.unauthorized(
          'The current password you entered is incorrect.',
          ERROR_CODES.INVALID_CURRENT_PASSWORD
        );
      }

      let resolvedSessionId = currentSessionId;
      if (!resolvedSessionId && refreshToken) {
        const session = await repository.findRefreshSessionByTokenHash(hashToken(refreshToken));
        if (session && Number(session.user_id) === Number(userId) && !session.revoked_at) {
          resolvedSessionId = session.id;
        }
      }

      const newPasswordHash = await hashPassword(newPassword, securityConfig.bcryptRounds);
      let revokedOtherSessions = 0;

      await transactionRunner(async (connection) => {
        await repository.updatePasswordHash(userId, newPasswordHash, connection);
        await repository.invalidateUnusedPasswordResetTokens(userId, connection);
        if (typeof repository.revokeOtherSessionsForUser === 'function') {
          revokedOtherSessions = await repository.revokeOtherSessionsForUser(
            userId,
            resolvedSessionId,
            connection
          );
        } else {
          revokedOtherSessions = await repository.revokeAllSessionsForUser(userId, connection);
        }
      });

      return {
        updated: true,
        revokedOtherSessions,
      };
    },

    async listSessions(userId, { currentSessionId = null, refreshToken = null } = {}) {
      const user = await repository.findUserById(userId);
      if (!user) {
        throw ApiError.unauthorized(
          'Authenticated user account could not be found.',
          ERROR_CODES.UNAUTHORIZED
        );
      }

      let resolvedSessionId = currentSessionId;
      if (!resolvedSessionId && refreshToken) {
        const session = await repository.findRefreshSessionByTokenHash(hashToken(refreshToken));
        if (session && Number(session.user_id) === Number(userId) && !session.revoked_at) {
          resolvedSessionId = session.id;
        }
      }

      const rows = await repository.findActiveSessionsByUserId(userId);
      const sessions = rows.map((row) => {
        const { deviceType, deviceLabel } = summarizeUserAgent(row.user_agent);
        return {
          id: row.id,
          is_current: Boolean(resolvedSessionId && Number(row.id) === Number(resolvedSessionId)),
          device_type: deviceType,
          device_label: deviceLabel,
          auth_method: 'Verified Email Auth',
          created_at: row.created_at ?? null,
          last_active_at: row.last_active_at ?? row.created_at ?? null,
          expires_at: row.expires_at ?? null,
        };
      });

      sessions.sort((a, b) => Number(b.is_current) - Number(a.is_current));

      return {
        sessions,
        capabilities: {
          session_revocation: true,
        },
      };
    },

    async revokeSession(userId, sessionId) {
      const numericId = Number(sessionId);
      const affected = await repository.revokeRefreshSession(numericId, userId);
      if (!affected) {
        throw ApiError.notFound(
          'Active session could not be found or has already been revoked.',
          ERROR_CODES.SESSION_NOT_FOUND
        );
      }
      return { revokedId: numericId };
    },

    async revokeOtherSessions(userId, { currentSessionId = null, refreshToken = null } = {}) {
      let resolvedSessionId = currentSessionId;
      if (!resolvedSessionId && refreshToken) {
        const session = await repository.findRefreshSessionByTokenHash(hashToken(refreshToken));
        if (session && Number(session.user_id) === Number(userId) && !session.revoked_at) {
          resolvedSessionId = session.id;
        }
      }

      const revokedCount = await repository.revokeOtherSessionsForUser(userId, resolvedSessionId);
      return {
        revoked: true,
        revokedCount,
      };
    },
  };
}

export const authService = createAuthService();

export default authService;
