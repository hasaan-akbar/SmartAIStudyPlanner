import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

const SESSION_SELECT_COLUMNS = `
  ss.id,
  ss.plan_id,
  ss.user_id,
  ss.subject_id,
  ss.task_id,
  ss.title,
  ss.starts_at,
  ss.ends_at,
  ss.planned_minutes,
  ss.actual_minutes,
  ss.actual_started_at,
  ss.actual_ended_at,
  ss.segment_started_at,
  ss.accumulated_seconds,
  ss.idempotency_key,
  ss.status,
  ss.notes,
  ss.created_at,
  ss.updated_at,
  s.name AS subject_name,
  s.code AS subject_code,
  s.color AS subject_color,
  t.title AS task_title,
  t.status AS task_status
`;

const SESSION_BASE_FROM = `
  FROM study_sessions ss
  LEFT JOIN subjects s ON s.id = ss.subject_id AND s.user_id = ss.user_id
  LEFT JOIN tasks t ON t.id = ss.task_id AND t.user_id = ss.user_id
`;

/**
 * Study sessions & focus timer data-access layer (`study_sessions`) (FR-SESSION-01..02, BR-01, BR-04).
 *
 * Security & Integrity Rules:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strict `ss.user_id = ?` ownership scoping on every query and mutation.
 * - Supports transactional `connection` injection for atomic state transitions and overlap checks.
 */
export const sessionRepository = {
  async findByIdForUser(sessionId, userId, connection = null) {
    const sql = `
      SELECT ${SESSION_SELECT_COLUMNS}
      ${SESSION_BASE_FROM}
      WHERE ss.id = ? AND ss.user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [sessionId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findByIdempotencyKeyForUser(userId, idempotencyKey, connection = null) {
    if (!idempotencyKey) return null;
    const sql = `
      SELECT ${SESSION_SELECT_COLUMNS}
      ${SESSION_BASE_FROM}
      WHERE ss.user_id = ? AND ss.idempotency_key = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId, idempotencyKey], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  /**
   * Finds the user's currently active (`in_progress`) or paused (`paused`) focus session,
   * prioritizing `in_progress` over `paused`.
   */
  async findActiveOrPausedForUser(userId, { activeOnly = false } = {}, connection = null) {
    const statusClause = activeOnly
      ? "ss.status = 'in_progress'"
      : "ss.status IN ('in_progress', 'paused')";
    const sql = `
      SELECT ${SESSION_SELECT_COLUMNS}
      ${SESSION_BASE_FROM}
      WHERE ss.user_id = ? AND ${statusClause}
      ORDER BY CASE WHEN ss.status = 'in_progress' THEN 0 ELSE 1 END, ss.updated_at DESC, ss.id DESC
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findInRangeForUser(
    userId,
    { from = null, to = null, subjectId = null, taskId = null, planId = null, status = null, page = 1, limit = 100 } = {},
    connection = null
  ) {
    const whereClauses = ['ss.user_id = ?'];
    const params = [userId];

    if (from) {
      whereClauses.push('ss.ends_at >= ?');
      params.push(toMySqlUtcDateTime(from));
    }
    if (to) {
      whereClauses.push('ss.starts_at <= ?');
      params.push(toMySqlUtcDateTime(to));
    }
    if (subjectId !== null && subjectId !== undefined) {
      whereClauses.push('ss.subject_id = ?');
      params.push(subjectId);
    }
    if (taskId !== null && taskId !== undefined) {
      whereClauses.push('ss.task_id = ?');
      params.push(taskId);
    }
    if (planId !== null && planId !== undefined) {
      whereClauses.push('ss.plan_id = ?');
      params.push(planId);
    }
    if (status) {
      whereClauses.push('ss.status = ?');
      params.push(status);
    }

    const whereSql = whereClauses.join(' AND ');
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
    const safeOffset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const [countRows] = await runSql(
      `SELECT COUNT(*) AS total FROM study_sessions ss WHERE ${whereSql}`,
      params,
      connection
    );
    const total = Number(countRows?.[0]?.total ?? 0);

    const listSql = `
      SELECT ${SESSION_SELECT_COLUMNS}
      ${SESSION_BASE_FROM}
      WHERE ${whereSql}
      ORDER BY ss.starts_at ASC, ss.id ASC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await runSql(listSql, [...params, safeLimit, safeOffset], connection);
    return {
      rows: Array.isArray(rows) ? rows : [],
      total,
    };
  },

  async findOverlappingForUser(userId, startsAt, endsAt, excludeSessionId = null, connection = null) {
    let sql = `
      SELECT id, title, starts_at, ends_at, status
      FROM study_sessions
      WHERE user_id = ?
        AND status IN ('scheduled', 'in_progress', 'paused')
        AND starts_at < ?
        AND ends_at > ?
    `;
    const params = [userId, toMySqlUtcDateTime(endsAt), toMySqlUtcDateTime(startsAt)];

    if (excludeSessionId !== null && excludeSessionId !== undefined) {
      sql += ' AND id <> ?';
      params.push(Number(excludeSessionId));
    }
    sql += ' LIMIT 1';

    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  // --- Ownership verification helpers for linked subject / task / plan ---

  async findOwnedSubject(subjectId, userId, connection = null) {
    const sql = 'SELECT id, user_id, name, code, color, status FROM subjects WHERE id = ? AND user_id = ? LIMIT 1';
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findOwnedTask(taskId, userId, connection = null) {
    const sql = 'SELECT id, user_id, subject_id, title, status FROM tasks WHERE id = ? AND user_id = ? LIMIT 1';
    const [rows] = await runSql(sql, [taskId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findOwnedPlan(planId, userId, connection = null) {
    const sql = 'SELECT id, user_id, title, status FROM study_plans WHERE id = ? AND user_id = ? LIMIT 1';
    const [rows] = await runSql(sql, [planId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createForUser(
    userId,
    {
      plan_id = null,
      subject_id = null,
      task_id = null,
      title = 'Focus Study Session',
      starts_at,
      ends_at,
      planned_minutes = 60,
      actual_minutes = null,
      actual_started_at = null,
      actual_ended_at = null,
      segment_started_at = null,
      accumulated_seconds = 0,
      idempotency_key = null,
      status = 'scheduled',
      notes = null,
    },
    connection = null
  ) {
    const sql = `
      INSERT INTO study_sessions (
        plan_id, user_id, subject_id, task_id, title,
        starts_at, ends_at, planned_minutes, actual_minutes,
        actual_started_at, actual_ended_at, segment_started_at,
        accumulated_seconds, idempotency_key, status, notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        plan_id ?? null,
        userId,
        subject_id ?? null,
        task_id ?? null,
        String(title || 'Focus Study Session').slice(0, 160),
        toMySqlUtcDateTime(starts_at),
        toMySqlUtcDateTime(ends_at),
        Math.max(1, Math.min(1440, Number(planned_minutes) || 60)),
        actual_minutes !== null && actual_minutes !== undefined ? Number(actual_minutes) : null,
        actual_started_at ? toMySqlUtcDateTime(actual_started_at) : null,
        actual_ended_at ? toMySqlUtcDateTime(actual_ended_at) : null,
        segment_started_at ? toMySqlUtcDateTime(segment_started_at) : null,
        Math.max(0, Math.floor(Number(accumulated_seconds) || 0)),
        idempotency_key ?? null,
        status,
        notes ?? null,
      ],
      connection
    );
    return this.findByIdForUser(result.insertId, userId, connection);
  },

  async updateForUser(sessionId, userId, updates, connection = null) {
    const columnMap = {
      subject_id: 'subject_id',
      task_id: 'task_id',
      title: 'title',
      starts_at: 'starts_at',
      ends_at: 'ends_at',
      planned_minutes: 'planned_minutes',
      actual_minutes: 'actual_minutes',
      actual_started_at: 'actual_started_at',
      actual_ended_at: 'actual_ended_at',
      segment_started_at: 'segment_started_at',
      accumulated_seconds: 'accumulated_seconds',
      idempotency_key: 'idempotency_key',
      status: 'status',
      notes: 'notes',
    };
    const dateColumns = new Set([
      'starts_at',
      'ends_at',
      'actual_started_at',
      'actual_ended_at',
      'segment_started_at',
    ]);

    const assignments = [];
    const params = [];

    for (const [key, column] of Object.entries(columnMap)) {
      if (updates[key] !== undefined) {
        assignments.push(`${column} = ?`);
        const val = updates[key];
        if (val === null) {
          params.push(null);
        } else if (dateColumns.has(key)) {
          params.push(toMySqlUtcDateTime(val));
        } else {
          params.push(val);
        }
      }
    }

    if (assignments.length === 0) {
      return this.findByIdForUser(sessionId, userId, connection);
    }

    params.push(sessionId, userId);
    const sql = `
      UPDATE study_sessions
      SET ${assignments.join(', ')}
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findByIdForUser(sessionId, userId, connection);
  },
};

export default sessionRepository;
