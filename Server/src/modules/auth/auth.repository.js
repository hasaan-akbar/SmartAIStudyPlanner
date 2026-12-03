import { ACCOUNT_STATUSES, ROLES } from '../../constants/roles.js';
import { PLAN_CODES, SUBSCRIPTION_STATUSES } from '../../constants/subscriptionPlans.js';
import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

/**
 * Helper running a parameterized query against either an active transaction connection
 * or the shared MySQL pool.
 * @param {string} sql
 * @param {unknown[]} params
 * @param {import('mysql2/promise').PoolConnection | null} [connection]
 */
function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Auth data-access layer for `users`, `user_profiles`, `subscriptions`, `user_sessions`,
 * `email_verification_tokens`, and `password_reset_tokens` (FR-AUTH-01..06, SRS §11).
 *
 * Security rules:
 * - 100% parameterized SQL (`?` placeholders) — never concatenating user input.
 * - Never stores plaintext passwords or raw single-use/refresh tokens.
 * - Public registration always inserts `role = 'STUDENT'`.
 */
export const authRepository = {
  async findUserByNormalizedEmail(email, connection = null) {
    const sql = `
      SELECT u.id, u.name, u.email, u.password_hash, u.role, u.email_verified_at,
             u.account_status, u.timezone, u.created_at, p.onboarding_completed_at
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE LOWER(u.email) = LOWER(?)
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [String(email).trim()], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findUserById(userId, connection = null) {
    const sql = `
      SELECT u.id, u.name, u.email, u.password_hash, u.role, u.email_verified_at,
             u.account_status, u.timezone, u.created_at, p.onboarding_completed_at
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  /**
   * Inserts a new STUDENT account, initializes its 1:1 `user_profiles` row,
   * and attaches the default `free` subscription plan if seeded.
   */
  async createUser({ name, email, passwordHash, timezone = 'UTC' }, connection = null) {
    const insertUserSql = `
      INSERT INTO users (name, email, password_hash, role, account_status, timezone)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [userResult] = await runSql(
      insertUserSql,
      [
        name,
        email,
        passwordHash,
        ROLES.STUDENT,
        ACCOUNT_STATUSES.PENDING_VERIFICATION,
        timezone,
      ],
      connection
    );

    const userId = userResult.insertId;

    await runSql(
      `INSERT INTO user_profiles (user_id) VALUES (?)`,
      [userId],
      connection
    );

    // Assign default FREE subscription if the 'free' catalog plan is seeded
    const [planRows] = await runSql(
      `SELECT id FROM subscription_plans WHERE code = ? LIMIT 1`,
      [PLAN_CODES.FREE],
      connection
    );
    const freePlanId = Array.isArray(planRows) && planRows[0] ? planRows[0].id : null;
    if (freePlanId) {
      await runSql(
        `INSERT INTO subscriptions (user_id, plan_id, status, starts_at, cancel_at_period_end)
         VALUES (?, ?, ?, UTC_TIMESTAMP(3), 0)`,
        [userId, freePlanId, SUBSCRIPTION_STATUSES.FREE],
        connection
      );
    }

    return this.findUserById(userId, connection);
  },

  async storeRefreshSession({ userId, tokenHash, userAgent = '', ipAddress = '', expiresAt }, connection = null) {
    const sql = `
      INSERT INTO user_sessions (user_id, token_hash, user_agent, ip_address, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        tokenHash,
        String(userAgent || '').slice(0, 255) || null,
        String(ipAddress || '').slice(0, 45) || null,
        toMySqlUtcDateTime(expiresAt),
      ],
      connection
    );
    return { id: result.insertId };
  },

  async findRefreshSessionByTokenHash(tokenHash, connection = null) {
    const sql = `
      SELECT id, user_id, token_hash, expires_at, revoked_at, created_at
      FROM user_sessions
      WHERE token_hash = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [tokenHash], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async revokeRefreshSession(sessionId, userId, connection = null) {
    const sql = `
      UPDATE user_sessions
      SET revoked_at = UTC_TIMESTAMP(3)
      WHERE id = ? AND user_id = ? AND revoked_at IS NULL
    `;
    const [result] = await runSql(sql, [sessionId, userId], connection);
    return result?.affectedRows || 0;
  },

  async revokeRefreshSessionByTokenHash(tokenHash, connection = null) {
    const sql = `
      UPDATE user_sessions
      SET revoked_at = UTC_TIMESTAMP(3)
      WHERE token_hash = ? AND revoked_at IS NULL
    `;
    const [result] = await runSql(sql, [tokenHash], connection);
    return result?.affectedRows || 0;
  },

  async revokeAllSessionsForUser(userId, connection = null) {
    const sql = `
      UPDATE user_sessions
      SET revoked_at = UTC_TIMESTAMP(3)
      WHERE user_id = ? AND revoked_at IS NULL
    `;
    const [result] = await runSql(sql, [userId], connection);
    return result?.affectedRows || 0;
  },

  async findActiveSessionsByUserId(userId, connection = null) {
    const sql = `
      SELECT id, user_id, user_agent, ip_address, expires_at, last_active_at, created_at
      FROM user_sessions
      WHERE user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
      ORDER BY last_active_at DESC, id DESC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async revokeOtherSessionsForUser(userId, excludeSessionId = null, connection = null) {
    if (excludeSessionId !== null && excludeSessionId !== undefined) {
      const sql = `
        UPDATE user_sessions
        SET revoked_at = UTC_TIMESTAMP(3)
        WHERE user_id = ? AND id <> ? AND revoked_at IS NULL
      `;
      const [result] = await runSql(sql, [userId, excludeSessionId], connection);
      return result?.affectedRows || 0;
    }
    return this.revokeAllSessionsForUser(userId, connection);
  },

  async invalidateUnusedEmailVerificationTokens(userId, connection = null) {
    const sql = `
      UPDATE email_verification_tokens
      SET used_at = UTC_TIMESTAMP(3)
      WHERE user_id = ? AND used_at IS NULL
    `;
    await runSql(sql, [userId], connection);
  },

  async saveEmailVerificationToken({ userId, tokenHash, expiresAt }, connection = null) {
    const sql = `
      INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
      VALUES (?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [userId, tokenHash, toMySqlUtcDateTime(expiresAt)],
      connection
    );
    return { id: result.insertId };
  },

  async findEmailVerificationTokenByHash(tokenHash, connection = null) {
    const sql = `
      SELECT id, user_id, token_hash, expires_at, used_at, created_at
      FROM email_verification_tokens
      WHERE token_hash = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [tokenHash], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async markEmailVerificationTokenUsed(tokenId, connection = null) {
    const sql = `
      UPDATE email_verification_tokens
      SET used_at = UTC_TIMESTAMP(3)
      WHERE id = ? AND used_at IS NULL
    `;
    const [result] = await runSql(sql, [tokenId], connection);
    return result?.affectedRows || 0;
  },

  async markUserEmailVerified(userId, connection = null) {
    const sql = `
      UPDATE users
      SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(3)),
          account_status = CASE
            WHEN account_status = ? THEN ?
            ELSE account_status
          END
      WHERE id = ?
    `;
    await runSql(
      sql,
      [ACCOUNT_STATUSES.PENDING_VERIFICATION, ACCOUNT_STATUSES.ACTIVE, userId],
      connection
    );
  },

  async invalidateUnusedPasswordResetTokens(userId, connection = null) {
    const sql = `
      UPDATE password_reset_tokens
      SET used_at = UTC_TIMESTAMP(3)
      WHERE user_id = ? AND used_at IS NULL
    `;
    await runSql(sql, [userId], connection);
  },

  async savePasswordResetToken({ userId, tokenHash, expiresAt }, connection = null) {
    const sql = `
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES (?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [userId, tokenHash, toMySqlUtcDateTime(expiresAt)],
      connection
    );
    return { id: result.insertId };
  },

  async findPasswordResetTokenByHash(tokenHash, connection = null) {
    const sql = `
      SELECT id, user_id, token_hash, expires_at, used_at, created_at
      FROM password_reset_tokens
      WHERE token_hash = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [tokenHash], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async markPasswordResetTokenUsed(tokenId, connection = null) {
    const sql = `
      UPDATE password_reset_tokens
      SET used_at = UTC_TIMESTAMP(3)
      WHERE id = ? AND used_at IS NULL
    `;
    const [result] = await runSql(sql, [tokenId], connection);
    return result?.affectedRows || 0;
  },

  async updatePasswordHash(userId, passwordHash, connection = null) {
    const sql = `
      UPDATE users
      SET password_hash = ?
      WHERE id = ?
    `;
    await runSql(sql, [passwordHash, userId], connection);
  },
};

export default authRepository;
