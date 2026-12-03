import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Authorized learner-scoped Global Search repository (`subjects`, `tasks`, `exams`, `study_sessions`).
 *
 * Security & privacy invariants:
 * - Every query strictly enforces `WHERE user_id = ?`.
 * - NEVER searches `users`, `admin_audit_logs`, `payments`, `support_requests`, or `ai_messages`.
 */
export const searchRepository = {
  async searchSubjectsForUser(userId, { q = '', showAll = false, limit = 20 }, connection = null) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    if (!q && !showAll) return [];

    if (!q && showAll) {
      const [rows] = await runSql(
        `SELECT id, name, code, difficulty, target_minutes, color, status
         FROM subjects
         WHERE user_id = ?
         ORDER BY status ASC, name ASC
         LIMIT ?`,
        [userId, safeLimit],
        connection
      );
      return Array.isArray(rows) ? rows : [];
    }

    const like = `%${q}%`;
    const [rows] = await runSql(
      `SELECT id, name, code, difficulty, target_minutes, color, status
       FROM subjects
       WHERE user_id = ?
         AND (name LIKE ? OR code LIKE ? OR description LIKE ?)
       ORDER BY status ASC, name ASC
       LIMIT ?`,
      [userId, like, like, like, safeLimit],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async searchTasksForUser(
    userId,
    { q = '', showAll = false, limit = 20, nowUtc = new Date() },
    connection = null
  ) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    if (!q && !showAll) return [];

    if (!q && showAll) {
      const [rows] = await runSql(
        `SELECT t.id, t.title, t.status, t.priority, t.due_at,
                s.code AS subject_code, s.name AS subject_name
         FROM tasks t
         LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
         WHERE t.user_id = ?
         ORDER BY CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END ASC, t.due_at ASC, t.id DESC
         LIMIT ?`,
        [userId, safeLimit],
        connection
      );
      return Array.isArray(rows) ? rows : [];
    }

    const isOverdueKeyword = q.toLowerCase() === 'overdue';
    const like = `%${q}%`;

    if (isOverdueKeyword) {
      const [rows] = await runSql(
        `SELECT t.id, t.title, t.status, t.priority, t.due_at,
                s.code AS subject_code, s.name AS subject_name
         FROM tasks t
         LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
         WHERE t.user_id = ?
           AND (
             (t.status <> 'completed' AND t.due_at IS NOT NULL AND t.due_at < ?)
             OR t.title LIKE ?
             OR t.description LIKE ?
           )
         ORDER BY t.due_at ASC, t.id DESC
         LIMIT ?`,
        [userId, toMySqlUtcDateTime(nowUtc), like, like, safeLimit],
        connection
      );
      return Array.isArray(rows) ? rows : [];
    }

    const [rows] = await runSql(
      `SELECT t.id, t.title, t.status, t.priority, t.due_at,
              s.code AS subject_code, s.name AS subject_name
       FROM tasks t
       LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
       WHERE t.user_id = ?
         AND (t.title LIKE ? OR t.description LIKE ? OR s.name LIKE ? OR s.code LIKE ?)
       ORDER BY CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END ASC, t.due_at ASC, t.id DESC
       LIMIT ?`,
      [userId, like, like, like, like, safeLimit],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async searchExamsForUser(userId, { q = '', showAll = false, limit = 20 }, connection = null) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    if (!q && !showAll) return [];

    if (!q && showAll) {
      const [rows] = await runSql(
        `SELECT e.id, e.title, e.starts_at, e.importance, e.location,
                s.code AS subject_code, s.name AS subject_name
         FROM exams e
         LEFT JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
         WHERE e.user_id = ?
         ORDER BY e.starts_at ASC
         LIMIT ?`,
        [userId, safeLimit],
        connection
      );
      return Array.isArray(rows) ? rows : [];
    }

    const like = `%${q}%`;
    const [rows] = await runSql(
      `SELECT e.id, e.title, e.starts_at, e.importance, e.location,
              s.code AS subject_code, s.name AS subject_name
       FROM exams e
       LEFT JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
       WHERE e.user_id = ?
         AND (e.title LIKE ? OR e.location LIKE ? OR e.notes LIKE ? OR s.name LIKE ? OR s.code LIKE ?)
       ORDER BY e.starts_at ASC
       LIMIT ?`,
      [userId, like, like, like, like, like, safeLimit],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async searchSessionsForUser(userId, { q = '', showAll = false, limit = 20 }, connection = null) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    if (!q && !showAll) return [];

    if (!q && showAll) {
      const [rows] = await runSql(
        `SELECT ss.id, ss.title, ss.starts_at, ss.planned_minutes, ss.status,
                s.code AS subject_code, s.name AS subject_name
         FROM study_sessions ss
         LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
         LEFT JOIN subjects s ON s.id = ss.subject_id AND s.user_id = ss.user_id
         WHERE ss.user_id = ?
           AND (ss.plan_id IS NULL OR sp.status IS NULL OR sp.status <> 'draft')
         ORDER BY ss.starts_at DESC
         LIMIT ?`,
        [userId, safeLimit],
        connection
      );
      return Array.isArray(rows) ? rows : [];
    }

    const like = `%${q}%`;
    const [rows] = await runSql(
      `SELECT ss.id, ss.title, ss.starts_at, ss.planned_minutes, ss.status,
              s.code AS subject_code, s.name AS subject_name
       FROM study_sessions ss
       LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
       LEFT JOIN subjects s ON s.id = ss.subject_id AND s.user_id = ss.user_id
       WHERE ss.user_id = ?
         AND (ss.plan_id IS NULL OR sp.status IS NULL OR sp.status <> 'draft')
         AND (ss.title LIKE ? OR ss.notes LIKE ? OR s.name LIKE ? OR s.code LIKE ?)
       ORDER BY ss.starts_at DESC
       LIMIT ?`,
      [userId, like, like, like, like, safeLimit],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },
};

export default searchRepository;
