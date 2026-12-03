import { ACCOUNT_STATUSES } from '../../constants/roles.js';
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
 * Data-access layer for Module 03 — Student Profile, Academic Preferences,
 * Connected Services (`user_integrations`), and Data Privacy (`data_export_requests`,
 * `account_deletion_requests`).
 *
 * Security rules:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strictly scoped to authenticated `userId` (BR-01).
 * - Never selects `password_hash` in ordinary profile/preference queries.
 */
export const userRepository = {
  async findById(userId, connection = null) {
    const sql = `
      SELECT u.id,
             u.name,
             u.email,
             u.role,
             u.email_verified_at,
             u.account_status,
             u.timezone,
             u.created_at,
             u.updated_at,
             p.avatar_url,
             p.education_level,
             p.institution,
             p.program,
             p.semester,
             p.academic_period,
             p.daily_study_goal_minutes,
             p.weekly_study_goal_hours,
             p.preferred_session_minutes,
             p.break_duration_minutes,
             p.break_reminders_enabled,
             p.default_horizon_days,
             p.scheduling_priority,
             p.subject_study_preferences_json,
             p.notification_preferences_json,
             p.privacy_consents_json,
             p.onboarding_completed_at,
             COALESCE(sp.name, 'Free') AS plan_tier,
             COALESCE(sp.code, 'free') AS plan_code
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      LEFT JOIN subscriptions s
        ON s.id = (
          SELECT s2.id
          FROM subscriptions s2
          WHERE s2.user_id = u.id
          ORDER BY s2.created_at DESC, s2.id DESC
          LIMIT 1
        )
      LEFT JOIN subscription_plans sp ON sp.id = s.plan_id
      WHERE u.id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findAuthCredentialsById(userId, connection = null) {
    const sql = `
      SELECT id, email, password_hash, account_status
      FROM users
      WHERE id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findByEmailExcludingUser(email, excludeUserId, connection = null) {
    const sql = `
      SELECT id, email
      FROM users
      WHERE LOWER(email) = LOWER(?) AND id <> ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [String(email).trim(), excludeUserId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async ensureUserProfile(userId, connection = null) {
    const sql = `
      INSERT IGNORE INTO user_profiles (user_id)
      VALUES (?)
    `;
    await runSql(sql, [userId], connection);
  },

  async updateUserRecord(userId, { name, email, emailChanged = false, timezone }, connection = null) {
    const assignments = [];
    const params = [];

    if (name !== undefined) {
      assignments.push('name = ?');
      params.push(name);
    }
    if (email !== undefined) {
      assignments.push('email = ?');
      params.push(email);
      if (emailChanged) {
        assignments.push('email_verified_at = NULL');
      }
    }
    if (timezone !== undefined) {
      assignments.push('timezone = ?');
      params.push(timezone);
    }

    if (assignments.length === 0) return;

    params.push(userId);
    const sql = `
      UPDATE users
      SET ${assignments.join(', ')}
      WHERE id = ?
    `;
    await runSql(sql, params, connection);
  },

  async updateProfileRecord(userId, fields, connection = null) {
    const allowedMap = {
      education_level: 'education_level',
      institution: 'institution',
      program: 'program',
      semester: 'semester',
      academic_period: 'academic_period',
    };

    const assignments = [];
    const params = [];

    for (const [key, column] of Object.entries(allowedMap)) {
      if (fields[key] !== undefined) {
        assignments.push(`${column} = ?`);
        params.push(fields[key]);
      }
    }

    if (assignments.length === 0) return;

    params.push(userId);
    const sql = `
      UPDATE user_profiles
      SET ${assignments.join(', ')}
      WHERE user_id = ?
    `;
    await runSql(sql, params, connection);
  },

  async updatePreferencesRecord(userId, fields, connection = null) {
    const assignments = [];
    const params = [];

    if (fields.daily_study_goal_minutes !== undefined) {
      assignments.push('daily_study_goal_minutes = ?');
      params.push(fields.daily_study_goal_minutes);
    }
    if (fields.weekly_study_goal_hours !== undefined) {
      assignments.push('weekly_study_goal_hours = ?');
      params.push(fields.weekly_study_goal_hours);
    }
    if (fields.preferred_session_minutes !== undefined) {
      assignments.push('preferred_session_minutes = ?');
      params.push(fields.preferred_session_minutes);
    }
    if (fields.break_duration_minutes !== undefined) {
      assignments.push('break_duration_minutes = ?');
      params.push(fields.break_duration_minutes);
    }
    if (fields.break_reminders_enabled !== undefined) {
      assignments.push('break_reminders_enabled = ?');
      params.push(fields.break_reminders_enabled ? 1 : 0);
    }
    if (fields.default_horizon_days !== undefined) {
      assignments.push('default_horizon_days = ?');
      params.push(fields.default_horizon_days);
    }
    if (fields.scheduling_priority !== undefined) {
      assignments.push('scheduling_priority = ?');
      params.push(fields.scheduling_priority);
    }
    if (fields.subject_study_preferences !== undefined) {
      assignments.push('subject_study_preferences_json = ?');
      params.push(JSON.stringify(fields.subject_study_preferences));
    }

    if (assignments.length === 0) return;

    params.push(userId);
    const sql = `
      UPDATE user_profiles
      SET ${assignments.join(', ')}
      WHERE user_id = ?
    `;
    await runSql(sql, params, connection);
  },

  async updateAvatarUrl(userId, avatarUrl, connection = null) {
    const sql = `
      UPDATE user_profiles
      SET avatar_url = ?
      WHERE user_id = ?
    `;
    await runSql(sql, [avatarUrl, userId], connection);
  },

  async updatePrivacyConsents(userId, consents, connection = null) {
    const sql = `
      UPDATE user_profiles
      SET privacy_consents_json = ?
      WHERE user_id = ?
    `;
    await runSql(sql, [JSON.stringify(consents), userId], connection);
  },

  // --- Connected Services (`user_integrations`) ---

  async findIntegrationsByUserId(userId, connection = null) {
    const sql = `
      SELECT id, user_id, provider, status, account_label, permissions_summary,
             connected_at, last_synced_at, revoked_at, created_at, updated_at
      FROM user_integrations
      WHERE user_id = ?
      ORDER BY id ASC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findIntegrationByProvider(userId, provider, connection = null) {
    const sql = `
      SELECT id, user_id, provider, status, account_label, permissions_summary,
             connected_at, last_synced_at, revoked_at, created_at, updated_at
      FROM user_integrations
      WHERE user_id = ? AND provider = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId, provider], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async upsertIntegrationConnection(
    userId,
    { provider, feedTokenHash, accountLabel, permissionsSummary, connectedAt },
    connection = null
  ) {
    const timestamp = toMySqlUtcDateTime(connectedAt);
    const sql = `
      INSERT INTO user_integrations (
        user_id, provider, status, feed_token_hash, account_label,
        permissions_summary, connected_at, last_synced_at, revoked_at
      )
      VALUES (?, ?, 'connected', ?, ?, ?, ?, NULL, NULL)
      ON DUPLICATE KEY UPDATE
        status = 'connected',
        feed_token_hash = VALUES(feed_token_hash),
        account_label = VALUES(account_label),
        permissions_summary = VALUES(permissions_summary),
        connected_at = VALUES(connected_at),
        revoked_at = NULL
    `;
    await runSql(
      sql,
      [userId, provider, feedTokenHash, accountLabel, permissionsSummary, timestamp],
      connection
    );
    return this.findIntegrationByProvider(userId, provider, connection);
  },

  async disconnectIntegration(userId, provider, { revokedAt }, connection = null) {
    const sql = `
      UPDATE user_integrations
      SET status = 'disconnected',
          feed_token_hash = NULL,
          revoked_at = ?
      WHERE user_id = ? AND provider = ? AND status = 'connected'
    `;
    const [result] = await runSql(
      sql,
      [toMySqlUtcDateTime(revokedAt), userId, provider],
      connection
    );
    return result?.affectedRows || 0;
  },

  // --- Data Privacy (`data_export_requests`, `account_deletion_requests`) ---

  async findLatestDataExport(userId, connection = null) {
    const sql = `
      SELECT id, user_id, format, status, requested_at, completed_at, expires_at, created_at
      FROM data_export_requests
      WHERE user_id = ?
      ORDER BY requested_at DESC, id DESC
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createDataExportRequest(
    userId,
    { format, status = 'queued', requestedAt, expiresAt },
    connection = null
  ) {
    const sql = `
      INSERT INTO data_export_requests (user_id, format, status, requested_at, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [userId, format, status, toMySqlUtcDateTime(requestedAt), toMySqlUtcDateTime(expiresAt)],
      connection
    );
    return {
      id: result.insertId,
      user_id: userId,
      format,
      status,
      requested_at: requestedAt.toISOString(),
      completed_at: null,
      expires_at: expiresAt.toISOString(),
    };
  },

  async findActiveDeletionRequest(userId, connection = null) {
    const sql = `
      SELECT id, user_id, status, reason, requested_at, scheduled_for, completed_at, created_at
      FROM account_deletion_requests
      WHERE user_id = ? AND status IN ('pending', 'scheduled')
      ORDER BY requested_at DESC, id DESC
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createDeletionRequest(
    userId,
    { status = 'scheduled', reason = null, requestedAt, scheduledFor },
    connection = null
  ) {
    const sql = `
      INSERT INTO account_deletion_requests (user_id, status, reason, requested_at, scheduled_for)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [userId, status, reason, toMySqlUtcDateTime(requestedAt), toMySqlUtcDateTime(scheduledFor)],
      connection
    );
    return {
      id: result.insertId,
      user_id: userId,
      status,
      reason,
      requested_at: requestedAt.toISOString(),
      scheduled_for: scheduledFor.toISOString(),
      completed_at: null,
    };
  },

  async markAccountDeletionPending(userId, connection = null) {
    const sql = `
      UPDATE users
      SET account_status = ?
      WHERE id = ?
    `;
    await runSql(sql, [ACCOUNT_STATUSES.DELETION_PENDING, userId], connection);
  },

  async revokeAllUserSessions(userId, connection = null) {
    const sql = `
      UPDATE user_sessions
      SET revoked_at = UTC_TIMESTAMP(3)
      WHERE user_id = ? AND revoked_at IS NULL
    `;
    const [result] = await runSql(sql, [userId], connection);
    return result?.affectedRows || 0;
  },
};

export default userRepository;
