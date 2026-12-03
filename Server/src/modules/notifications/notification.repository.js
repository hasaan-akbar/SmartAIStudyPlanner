import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

const NOTIFICATION_COLUMNS = `
  id,
  user_id,
  type,
  entity_type,
  entity_id,
  dedupe_key,
  title,
  body,
  action_url,
  action_label,
  read_at,
  archived_at,
  created_at
`;

/**
 * Notifications & preferences data-access layer (`notifications`, `user_profiles`, `users`)
 * strictly scoped by authenticated `user_id` (FR-NOTIF-01..02, BR-01).
 */
export const notificationRepository = {
  async listForUser(
    userId,
    { page = 1, limit = 50, read = 'all', category = 'all', includeArchived = false } = {},
    connection = null
  ) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['user_id = ?'];
    const params = [userId];

    if (!includeArchived) {
      where.push('archived_at IS NULL');
    }

    if (read === 'unread') {
      where.push('read_at IS NULL');
    } else if (read === 'read') {
      where.push('read_at IS NOT NULL');
    }

    if (category && category !== 'all') {
      if (category === 'account') {
        where.push("type IN ('account', 'system')");
      } else {
        where.push('type = ?');
        params.push(category);
      }
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows], [unreadRows]] = await Promise.all([
      runSql(
        `SELECT ${NOTIFICATION_COLUMNS}
         FROM notifications
         WHERE ${whereSql}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(id) AS total
         FROM notifications
         WHERE ${whereSql}`,
        params,
        connection
      ),
      runSql(
        `SELECT COUNT(id) AS unread_count
         FROM notifications
         WHERE user_id = ?
           AND archived_at IS NULL
           AND read_at IS NULL`,
        [userId],
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      unreadCount: Number(unreadRows?.[0]?.unread_count || 0),
      page: safePage,
      limit: safeLimit,
    };
  },

  async findByIdForUser(notificationId, userId, connection = null) {
    const [rows] = await runSql(
      `SELECT ${NOTIFICATION_COLUMNS}
       FROM notifications
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [notificationId, userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findByDedupeKeyForUser(userId, dedupeKey, connection = null) {
    if (!dedupeKey) return null;
    const [rows] = await runSql(
      `SELECT ${NOTIFICATION_COLUMNS}
       FROM notifications
       WHERE user_id = ? AND dedupe_key = ?
       LIMIT 1`,
      [userId, dedupeKey],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async createForUser(
    userId,
    {
      type = 'reminder',
      entity_type = null,
      entity_id = null,
      dedupe_key = null,
      title,
      body,
      action_url = null,
      action_label = null,
    },
    connection = null
  ) {
    try {
      const [result] = await runSql(
        `INSERT INTO notifications (
           user_id,
           type,
           entity_type,
           entity_id,
           dedupe_key,
           title,
           body,
           action_url,
           action_label
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          type,
          entity_type,
          entity_id,
          dedupe_key,
          title,
          body,
          action_url,
          action_label,
        ],
        connection
      );
      const inserted = await this.findByIdForUser(result.insertId, userId, connection);
      return { created: true, duplicate: false, row: inserted };
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY' && dedupe_key) {
        const existing = await this.findByDedupeKeyForUser(userId, dedupe_key, connection);
        return { created: false, duplicate: true, row: existing };
      }
      throw error;
    }
  },

  async setReadStateForUser(notificationId, userId, isRead, nowUtc = new Date(), connection = null) {
    const readAtSql = isRead ? toMySqlUtcDateTime(nowUtc) : null;
    const [result] = await runSql(
      `UPDATE notifications
       SET read_at = ?
       WHERE id = ? AND user_id = ? AND archived_at IS NULL`,
      [readAtSql, notificationId, userId],
      connection
    );
    if (!result || result.affectedRows === 0) {
      return null;
    }
    return this.findByIdForUser(notificationId, userId, connection);
  },

  async markAllReadForUser(userId, nowUtc = new Date(), connection = null) {
    const [result] = await runSql(
      `UPDATE notifications
       SET read_at = ?
       WHERE user_id = ?
         AND archived_at IS NULL
         AND read_at IS NULL`,
      [toMySqlUtcDateTime(nowUtc), userId],
      connection
    );
    return Number(result?.affectedRows || 0);
  },

  async archiveForUser(notificationId, userId, nowUtc = new Date(), connection = null) {
    const [result] = await runSql(
      `UPDATE notifications
       SET archived_at = COALESCE(archived_at, ?)
       WHERE id = ? AND user_id = ?`,
      [toMySqlUtcDateTime(nowUtc), notificationId, userId],
      connection
    );
    if (!result || result.affectedRows === 0) {
      return null;
    }
    return this.findByIdForUser(notificationId, userId, connection);
  },

  async deletePermanentlyForUser(notificationId, userId, connection = null) {
    const [result] = await runSql(
      `DELETE FROM notifications
       WHERE id = ? AND user_id = ?`,
      [notificationId, userId],
      connection
    );
    return Number(result?.affectedRows || 0) > 0;
  },

  async findUserNotificationContext(userId, connection = null) {
    const [rows] = await runSql(
      `SELECT
         u.id AS user_id,
         u.email,
         u.full_name,
         u.email_verified_at,
         u.timezone,
         up.notification_preferences_json,
         up.updated_at AS preferences_updated_at
       FROM users u
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async saveUserNotificationPreferences(userId, preferencesObject, connection = null) {
    const serialized = JSON.stringify(preferencesObject);
    await runSql(
      `INSERT INTO user_profiles (user_id, notification_preferences_json)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE
         notification_preferences_json = VALUES(notification_preferences_json),
         updated_at = CURRENT_TIMESTAMP(3)`,
      [userId, serialized],
      connection
    );
    return this.findUserNotificationContext(userId, connection);
  },

  /**
   * Queries upcoming exams, approaching task deadlines, and imminent scheduled study sessions
   * for on-demand/scheduled event reminder generation (read-only queries scoped to user_id).
   */
  async findUpcomingReminderCandidates(
    userId,
    { nowUtc = new Date(), examWindowEndUtc, taskWindowEndUtc, sessionWindowEndUtc },
    connection = null
  ) {
    const nowSql = toMySqlUtcDateTime(nowUtc);

    const [[exams], [tasks], [sessions]] = await Promise.all([
      runSql(
        `SELECT e.id, e.title, e.starts_at, s.name AS subject_name, s.code AS subject_code
         FROM exams e
         LEFT JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
         WHERE e.user_id = ?
           AND e.starts_at >= ?
           AND e.starts_at <= ?
         ORDER BY e.starts_at ASC
         LIMIT 25`,
        [userId, nowSql, toMySqlUtcDateTime(examWindowEndUtc)],
        connection
      ),
      runSql(
        `SELECT t.id, t.title, t.due_at, t.priority, s.name AS subject_name
         FROM tasks t
         LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
         WHERE t.user_id = ?
           AND t.status <> 'completed'
           AND t.due_at IS NOT NULL
           AND t.due_at >= ?
           AND t.due_at <= ?
         ORDER BY t.due_at ASC
         LIMIT 25`,
        [userId, nowSql, toMySqlUtcDateTime(taskWindowEndUtc)],
        connection
      ),
      runSql(
        `SELECT ss.id, ss.title, ss.starts_at, ss.planned_minutes, s.name AS subject_name
         FROM study_sessions ss
         LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
         LEFT JOIN subjects s ON s.id = ss.subject_id AND s.user_id = ss.user_id
         WHERE ss.user_id = ?
           AND ss.status = 'scheduled'
           AND (ss.plan_id IS NULL OR sp.status IS NULL OR sp.status <> 'draft')
           AND ss.starts_at >= ?
           AND ss.starts_at <= ?
         ORDER BY ss.starts_at ASC
         LIMIT 25`,
        [userId, nowSql, toMySqlUtcDateTime(sessionWindowEndUtc)],
        connection
      ),
    ]);

    return {
      exams: Array.isArray(exams) ? exams : [],
      tasks: Array.isArray(tasks) ? tasks : [],
      sessions: Array.isArray(sessions) ? sessions : [],
    };
  },
};

export default notificationRepository;
