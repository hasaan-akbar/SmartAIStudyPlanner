import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Calendar & timetable data-access layer (SRS §9, BR-01, NFR-PERF-01).
 *
 * Reads canonical records directly from `study_sessions`, `tasks`, `exams`,
 * `availability_rules`, `availability_exceptions`, and standalone `calendar_events`
 * using composite date-range indexes — NEVER duplicating tasks, exams, or sessions
 * into `calendar_events`.
 */
export const calendarRepository = {
  async findUserTimezone(userId, connection = null) {
    const sql = 'SELECT timezone FROM users WHERE id = ? LIMIT 1';
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) && rows[0]?.timezone ? String(rows[0].timezone) : 'UTC';
  },

  /**
   * Fetches confirmed/active study sessions overlapping `[fromUtc, toUtc]`
   * (uses `idx_study_sessions_user_range`). Excludes sessions from unconfirmed draft plans.
   */
  async findStudySessionsInRange(
    userId,
    { fromUtc, toUtc, subjectId = null, planId = null },
    connection = null
  ) {
    const whereClauses = [
      'ss.user_id = ?',
      'ss.starts_at <= ?',
      'ss.ends_at >= ?',
      "(ss.plan_id IS NULL OR sp.status IN ('active', 'archived') OR ss.status IN ('completed', 'in_progress'))",
    ];
    const params = [userId, toMySqlUtcDateTime(toUtc), toMySqlUtcDateTime(fromUtc)];

    if (subjectId !== null && subjectId !== undefined) {
      whereClauses.push('ss.subject_id = ?');
      params.push(Number(subjectId));
    }
    if (planId !== null && planId !== undefined) {
      whereClauses.push('ss.plan_id = ?');
      params.push(Number(planId));
    }

    const sql = `
      SELECT ss.id,
             ss.plan_id,
             ss.subject_id,
             ss.task_id,
             ss.title,
             ss.starts_at,
             ss.ends_at,
             ss.planned_minutes,
             ss.actual_minutes,
             ss.status,
             ss.notes,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color,
             sp.title AS plan_title,
             sp.status AS plan_status,
             sp.generation_source AS plan_generation_source
      FROM study_sessions ss
      LEFT JOIN subjects s ON s.id = ss.subject_id AND s.user_id = ss.user_id
      LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY ss.starts_at ASC, ss.id ASC
    `;
    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows : [];
  },

  /**
   * Fetches tasks with `due_at` inside `[fromUtc, toUtc]` (uses `idx_tasks_user_due_at`).
   */
  async findTaskDeadlinesInRange(userId, { fromUtc, toUtc, subjectId = null }, connection = null) {
    const whereClauses = [
      't.user_id = ?',
      't.due_at IS NOT NULL',
      't.due_at >= ?',
      't.due_at <= ?',
    ];
    const params = [userId, toMySqlUtcDateTime(fromUtc), toMySqlUtcDateTime(toUtc)];

    if (subjectId !== null && subjectId !== undefined) {
      whereClauses.push('t.subject_id = ?');
      params.push(Number(subjectId));
    }

    const sql = `
      SELECT t.id,
             t.subject_id,
             t.title,
             t.description,
             t.due_at,
             t.priority,
             t.estimated_minutes,
             t.status,
             t.completed_at,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color
      FROM tasks t
      LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY t.due_at ASC, t.id ASC
    `;
    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows : [];
  },

  /**
   * Fetches exams with `starts_at` inside `[fromUtc, toUtc]` (uses `idx_exams_user_starts_at`).
   */
  async findExamsInRange(userId, { fromUtc, toUtc, subjectId = null }, connection = null) {
    const whereClauses = ['e.user_id = ?', 'e.starts_at >= ?', 'e.starts_at <= ?'];
    const params = [userId, toMySqlUtcDateTime(fromUtc), toMySqlUtcDateTime(toUtc)];

    if (subjectId !== null && subjectId !== undefined) {
      whereClauses.push('e.subject_id = ?');
      params.push(Number(subjectId));
    }

    const sql = `
      SELECT e.id,
             e.subject_id,
             e.title,
             e.starts_at,
             e.importance,
             e.location,
             e.notes,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color
      FROM exams e
      JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY e.starts_at ASC, e.id ASC
    `;
    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows : [];
  },

  /**
   * Fetches active recurring weekly availability rules (uses `idx_availability_rules_user_weekday`).
   */
  async findAvailabilityRulesForUser(userId, connection = null) {
    const sql = `
      SELECT id, weekday, start_time, end_time, max_study_minutes, is_active
      FROM availability_rules
      WHERE user_id = ? AND is_active = 1
      ORDER BY weekday ASC, start_time ASC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  /**
   * Fetches availability exceptions overlapping `[fromUtc, toUtc]`
   * (uses `idx_availability_exceptions_user_range`).
   */
  async findAvailabilityExceptionsInRange(userId, { fromUtc, toUtc }, connection = null) {
    const sql = `
      SELECT id, starts_at, ends_at, exception_type, notes
      FROM availability_exceptions
      WHERE user_id = ? AND starts_at <= ? AND ends_at >= ?
      ORDER BY starts_at ASC, id ASC
    `;
    const [rows] = await runSql(
      sql,
      [userId, toMySqlUtcDateTime(toUtc), toMySqlUtcDateTime(fromUtc)],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  /**
   * Fetches standalone editable `calendar_events` overlapping `[fromUtc, toUtc]`
   * (uses `idx_calendar_events_user_range` / `idx_calendar_events_user_type_starts`).
   */
  async findEventsInRangeForUser(
    userId,
    { fromUtc = null, toUtc = null, eventType = null, page = 1, limit = 100 } = {},
    connection = null
  ) {
    const whereClauses = ['user_id = ?'];
    const params = [userId];

    if (fromUtc) {
      whereClauses.push('ends_at >= ?');
      params.push(toMySqlUtcDateTime(fromUtc));
    }
    if (toUtc) {
      whereClauses.push('starts_at <= ?');
      params.push(toMySqlUtcDateTime(toUtc));
    }
    if (eventType) {
      whereClauses.push('event_type = ?');
      params.push(eventType);
    }

    const whereSql = whereClauses.join(' AND ');
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
    const safeOffset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const [countRows] = await runSql(
      `SELECT COUNT(*) AS total FROM calendar_events WHERE ${whereSql}`,
      params,
      connection
    );
    const total = Number(countRows?.[0]?.total ?? 0);

    const sql = `
      SELECT id, user_id, title, event_type, starts_at, ends_at, reference_type, reference_id, notes, created_at, updated_at
      FROM calendar_events
      WHERE ${whereSql}
      ORDER BY starts_at ASC, id ASC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await runSql(sql, [...params, safeLimit, safeOffset], connection);
    return {
      rows: Array.isArray(rows) ? rows : [],
      total,
    };
  },

  async findEventByIdForUser(eventId, userId, connection = null) {
    const sql = `
      SELECT id, user_id, title, event_type, starts_at, ends_at, reference_type, reference_id, notes, created_at, updated_at
      FROM calendar_events
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [eventId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createEventForUser(
    userId,
    { title, event_type = 'personal', starts_at, ends_at, notes = null },
    connection = null
  ) {
    const sql = `
      INSERT INTO calendar_events (user_id, title, event_type, starts_at, ends_at, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        String(title).slice(0, 160),
        event_type,
        toMySqlUtcDateTime(starts_at),
        toMySqlUtcDateTime(ends_at),
        notes ?? null,
      ],
      connection
    );
    return this.findEventByIdForUser(result.insertId, userId, connection);
  },

  async updateEventForUser(eventId, userId, updates, connection = null) {
    const columnMap = {
      title: 'title',
      event_type: 'event_type',
      starts_at: 'starts_at',
      ends_at: 'ends_at',
      notes: 'notes',
    };
    const assignments = [];
    const params = [];

    for (const [key, column] of Object.entries(columnMap)) {
      if (updates[key] !== undefined) {
        assignments.push(`${column} = ?`);
        const val = updates[key];
        params.push(
          (key === 'starts_at' || key === 'ends_at') && val !== null
            ? toMySqlUtcDateTime(val)
            : val
        );
      }
    }

    if (assignments.length === 0) {
      return this.findEventByIdForUser(eventId, userId, connection);
    }

    params.push(eventId, userId);
    const sql = `
      UPDATE calendar_events
      SET ${assignments.join(', ')}
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findEventByIdForUser(eventId, userId, connection);
  },

  async deleteEventForUser(eventId, userId, connection = null) {
    const sql = 'DELETE FROM calendar_events WHERE id = ? AND user_id = ?';
    const [result] = await runSql(sql, [eventId, userId], connection);
    return result?.affectedRows || 0;
  },
};

export default calendarRepository;
