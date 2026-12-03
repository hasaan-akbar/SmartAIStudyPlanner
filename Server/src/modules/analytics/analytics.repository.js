import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * SQL expression for authoritative actual study minutes on completed sessions.
 * Priority: explicit actual_minutes > accumulated_seconds > actual_started_at..actual_ended_at > starts_at..ends_at.
 * Non-completed sessions always contribute 0 actual minutes.
 */
const AUTHORITATIVE_ACTUAL_MINUTES_SQL = `
  CASE
    WHEN ss.status <> 'completed' THEN 0
    WHEN ss.actual_minutes IS NOT NULL AND ss.actual_minutes > 0 THEN ss.actual_minutes
    WHEN ss.accumulated_seconds IS NOT NULL AND ss.accumulated_seconds > 0
      THEN GREATEST(1, ROUND(ss.accumulated_seconds / 60))
    WHEN ss.actual_started_at IS NOT NULL AND ss.actual_ended_at IS NOT NULL AND ss.actual_ended_at > ss.actual_started_at
      THEN GREATEST(1, ROUND(TIMESTAMPDIFF(SECOND, ss.actual_started_at, ss.actual_ended_at) / 60))
    WHEN ss.starts_at IS NOT NULL AND ss.ends_at IS NOT NULL AND ss.ends_at > ss.starts_at
      THEN GREATEST(1, ROUND(TIMESTAMPDIFF(SECOND, ss.starts_at, ss.ends_at) / 60))
    ELSE 0
  END
`;

/**
 * SQL expression for planned study minutes on a session.
 */
const AUTHORITATIVE_PLANNED_MINUTES_SQL = `
  CASE
    WHEN ss.planned_minutes IS NOT NULL AND ss.planned_minutes > 0 THEN ss.planned_minutes
    WHEN ss.starts_at IS NOT NULL AND ss.ends_at IS NOT NULL AND ss.ends_at > ss.starts_at
      THEN GREATEST(1, ROUND(TIMESTAMPDIFF(SECOND, ss.starts_at, ss.ends_at) / 60))
    ELSE 0
  END
`;

/**
 * Progress analytics aggregation repository (FR-DASH-02).
 * Queries persisted `study_sessions`, `tasks`, `exams`, `subjects`, and `study_plans`
 * strictly scoped by authenticated `user_id` without duplicating analytics records.
 */
export const analyticsRepository = {
  async getDashboardSnapshot(_userId, _window) {
    throw ApiError.notImplemented('analyticsRepository.getDashboardSnapshot is awaiting implementation.');
  },

  async findUserTimezone(userId, connection = null) {
    const [rows] = await runSql(
      `SELECT timezone
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId],
      connection
    );
    return Array.isArray(rows) && rows[0]?.timezone ? String(rows[0].timezone) : 'UTC';
  },

  async findOwnedSubjectById(userId, subjectId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, name, code, color, target_minutes, status
       FROM subjects
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [subjectId, userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async getSessionSummaryInRange(userId, { fromUtc, toUtc, subjectId = null }, connection = null) {
    const params = [userId, toMySqlUtcDateTime(fromUtc), toMySqlUtcDateTime(toUtc)];
    let subjectFilter = '';
    if (subjectId !== null) {
      subjectFilter = 'AND ss.subject_id = ?';
      params.push(subjectId);
    }

    const [rows] = await runSql(
      `SELECT
         COUNT(ss.id) AS total_sessions,
         COALESCE(SUM(CASE WHEN ss.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_sessions,
         COALESCE(SUM(CASE WHEN ss.status = 'skipped' THEN 1 ELSE 0 END), 0) AS skipped_sessions,
         COALESCE(SUM(CASE WHEN ss.status IN ('in_progress', 'paused') THEN 1 ELSE 0 END), 0) AS in_progress_sessions,
         COALESCE(SUM(CASE WHEN ss.status = 'scheduled' THEN 1 ELSE 0 END), 0) AS scheduled_sessions,
         COALESCE(SUM(${AUTHORITATIVE_PLANNED_MINUTES_SQL}), 0) AS planned_minutes,
         COALESCE(SUM(${AUTHORITATIVE_ACTUAL_MINUTES_SQL}), 0) AS actual_minutes
       FROM study_sessions ss
       LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
       WHERE ss.user_id = ?
         AND (ss.plan_id IS NULL OR sp.status IS NULL OR sp.status <> 'draft')
         AND ss.starts_at >= ?
         AND ss.starts_at <= ?
         ${subjectFilter}`,
      params,
      connection
    );

    const row = Array.isArray(rows) && rows[0] ? rows[0] : {};
    return {
      total_sessions: Number(row.total_sessions || 0),
      completed_sessions: Number(row.completed_sessions || 0),
      skipped_sessions: Number(row.skipped_sessions || 0),
      in_progress_sessions: Number(row.in_progress_sessions || 0),
      scheduled_sessions: Number(row.scheduled_sessions || 0),
      planned_minutes: Number(row.planned_minutes || 0),
      actual_minutes: Number(row.actual_minutes || 0),
    };
  },

  async getTaskSummaryInRange(userId, { fromUtc, toUtc, subjectId = null, nowUtc }, connection = null) {
    const nowSql = toMySqlUtcDateTime(nowUtc);
    const fromSql = toMySqlUtcDateTime(fromUtc);
    const toSql = toMySqlUtcDateTime(toUtc);

    const params = [nowSql, userId, fromSql, toSql, toSql];
    let subjectFilter = '';
    if (subjectId !== null) {
      subjectFilter = 'AND t.subject_id = ?';
      params.push(subjectId);
    }

    const [rows] = await runSql(
      `SELECT
         COUNT(t.id) AS total_tasks,
         COALESCE(SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_tasks,
         COALESCE(SUM(CASE WHEN t.status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_tasks,
         COALESCE(SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress_tasks,
         COALESCE(SUM(CASE WHEN t.status <> 'completed' AND t.due_at IS NOT NULL AND t.due_at < ? THEN 1 ELSE 0 END), 0) AS overdue_tasks
       FROM tasks t
       WHERE t.user_id = ?
         AND (
           (COALESCE(t.completed_at, t.due_at) BETWEEN ? AND ?)
           OR (t.due_at IS NULL AND t.completed_at IS NULL AND t.created_at <= ?)
         )
         ${subjectFilter}`,
      params,
      connection
    );

    const row = Array.isArray(rows) && rows[0] ? rows[0] : {};
    return {
      total_tasks: Number(row.total_tasks || 0),
      completed_tasks: Number(row.completed_tasks || 0),
      pending_tasks: Number(row.pending_tasks || 0),
      in_progress_tasks: Number(row.in_progress_tasks || 0),
      overdue_tasks: Number(row.overdue_tasks || 0),
    };
  },

  async getSubjectAggregatesInRange(userId, { fromUtc, toUtc, subjectId = null }, connection = null) {
    const fromSql = toMySqlUtcDateTime(fromUtc);
    const toSql = toMySqlUtcDateTime(toUtc);

    const subjectParams = [userId];
    let subjectWhere = '';
    if (subjectId !== null) {
      subjectWhere = 'AND s.id = ?';
      subjectParams.push(subjectId);
    }

    const sessionParams = [userId, fromSql, toSql];
    let sessionSubjectFilter = '';
    if (subjectId !== null) {
      sessionSubjectFilter = 'AND ss.subject_id = ?';
      sessionParams.push(subjectId);
    }

    const taskParams = [userId, fromSql, toSql, toSql];
    let taskSubjectFilter = '';
    if (subjectId !== null) {
      taskSubjectFilter = 'AND t.subject_id = ?';
      taskParams.push(subjectId);
    }

    // Separate grouped queries prevent M x N join row multiplication between sessions and tasks.
    const [[subjects], [sessionGroups], [taskGroups]] = await Promise.all([
      runSql(
        `SELECT s.id, s.name, s.code, s.color, s.target_minutes, s.status
         FROM subjects s
         WHERE s.user_id = ?
           ${subjectWhere}
         ORDER BY s.name ASC`,
        subjectParams,
        connection
      ),
      runSql(
        `SELECT
           ss.subject_id,
           COUNT(ss.id) AS total_sessions,
           COALESCE(SUM(CASE WHEN ss.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_sessions,
           COALESCE(SUM(${AUTHORITATIVE_PLANNED_MINUTES_SQL}), 0) AS planned_minutes,
           COALESCE(SUM(${AUTHORITATIVE_ACTUAL_MINUTES_SQL}), 0) AS actual_minutes
         FROM study_sessions ss
         LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
         WHERE ss.user_id = ?
           AND (ss.plan_id IS NULL OR sp.status IS NULL OR sp.status <> 'draft')
           AND ss.starts_at >= ?
           AND ss.starts_at <= ?
           ${sessionSubjectFilter}
         GROUP BY ss.subject_id`,
        sessionParams,
        connection
      ),
      runSql(
        `SELECT
           t.subject_id,
           COUNT(t.id) AS total_tasks,
           COALESCE(SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_tasks,
           COALESCE(SUM(CASE WHEN t.status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_tasks,
           COALESCE(SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress_tasks
         FROM tasks t
         WHERE t.user_id = ?
           AND (
             (COALESCE(t.completed_at, t.due_at) BETWEEN ? AND ?)
             OR (t.due_at IS NULL AND t.completed_at IS NULL AND t.created_at <= ?)
           )
           ${taskSubjectFilter}
         GROUP BY t.subject_id`,
        taskParams,
        connection
      ),
    ]);

    return {
      subjects: Array.isArray(subjects) ? subjects : [],
      sessionGroups: (Array.isArray(sessionGroups) ? sessionGroups : []).map((row) => ({
        subject_id: row.subject_id === null ? null : Number(row.subject_id),
        total_sessions: Number(row.total_sessions || 0),
        completed_sessions: Number(row.completed_sessions || 0),
        planned_minutes: Number(row.planned_minutes || 0),
        actual_minutes: Number(row.actual_minutes || 0),
      })),
      taskGroups: (Array.isArray(taskGroups) ? taskGroups : []).map((row) => ({
        subject_id: row.subject_id === null ? null : Number(row.subject_id),
        total_tasks: Number(row.total_tasks || 0),
        completed_tasks: Number(row.completed_tasks || 0),
        pending_tasks: Number(row.pending_tasks || 0),
        in_progress_tasks: Number(row.in_progress_tasks || 0),
      })),
    };
  },

  async getSessionsForTrendAndInsights(
    userId,
    { fromUtc, toUtc, subjectId = null },
    connection = null
  ) {
    const params = [userId, toMySqlUtcDateTime(fromUtc), toMySqlUtcDateTime(toUtc)];
    let subjectFilter = '';
    if (subjectId !== null) {
      subjectFilter = 'AND ss.subject_id = ?';
      params.push(subjectId);
    }

    const [rows] = await runSql(
      `SELECT
         ss.id,
         ss.subject_id,
         ss.starts_at,
         ss.ends_at,
         ss.actual_started_at,
         ss.actual_ended_at,
         ss.planned_minutes,
         ss.actual_minutes,
         ss.accumulated_seconds,
         ss.status
       FROM study_sessions ss
       LEFT JOIN study_plans sp ON sp.id = ss.plan_id AND sp.user_id = ss.user_id
       WHERE ss.user_id = ?
         AND (ss.plan_id IS NULL OR sp.status IS NULL OR sp.status <> 'draft')
         AND ss.starts_at >= ?
         AND ss.starts_at <= ?
         ${subjectFilter}
       ORDER BY ss.starts_at ASC`,
      params,
      connection
    );

    return Array.isArray(rows) ? rows : [];
  },

  async getCompletedTaskTimestampsInRange(
    userId,
    { fromUtc, toUtc, subjectId = null },
    connection = null
  ) {
    const params = [userId, toMySqlUtcDateTime(fromUtc), toMySqlUtcDateTime(toUtc)];
    let subjectFilter = '';
    if (subjectId !== null) {
      subjectFilter = 'AND t.subject_id = ?';
      params.push(subjectId);
    }

    const [rows] = await runSql(
      `SELECT COALESCE(t.completed_at, t.due_at) AS completed_ref_at
       FROM tasks t
       WHERE t.user_id = ?
         AND t.status = 'completed'
         AND COALESCE(t.completed_at, t.due_at) BETWEEN ? AND ?
         ${subjectFilter}
       ORDER BY completed_ref_at ASC`,
      params,
      connection
    );

    return Array.isArray(rows) ? rows : [];
  },

  async getExamAndPlanSummary(
    userId,
    { fromUtc, toUtc, subjectId = null, nowUtc },
    connection = null
  ) {
    const nowSql = toMySqlUtcDateTime(nowUtc);
    const fromSql = toMySqlUtcDateTime(fromUtc);
    const toSql = toMySqlUtcDateTime(toUtc);

    const examParams = [nowSql, nowSql, userId, fromSql, toSql];
    let examSubjectFilter = '';
    if (subjectId !== null) {
      examSubjectFilter = 'AND e.subject_id = ?';
      examParams.push(subjectId);
    }

    const [[examRows], [planRows]] = await Promise.all([
      runSql(
        `SELECT
           COUNT(e.id) AS total_exams,
           COALESCE(SUM(CASE WHEN e.starts_at >= ? THEN 1 ELSE 0 END), 0) AS upcoming_exams,
           COALESCE(SUM(CASE WHEN e.starts_at < ? THEN 1 ELSE 0 END), 0) AS completed_exams
         FROM exams e
         WHERE e.user_id = ?
           AND e.starts_at >= ?
           AND e.starts_at <= ?
           ${examSubjectFilter}`,
        examParams,
        connection
      ),
      runSql(
        `SELECT
           COUNT(sp.id) AS total_plans,
           COALESCE(SUM(CASE WHEN sp.status = 'active' THEN 1 ELSE 0 END), 0) AS active_plans
         FROM study_plans sp
         WHERE sp.user_id = ?`,
        [userId],
        connection
      ),
    ]);

    const exam = Array.isArray(examRows) && examRows[0] ? examRows[0] : {};
    const plan = Array.isArray(planRows) && planRows[0] ? planRows[0] : {};

    return {
      total_exams: Number(exam.total_exams || 0),
      upcoming_exams: Number(exam.upcoming_exams || 0),
      completed_exams: Number(exam.completed_exams || 0),
      total_plans: Number(plan.total_plans || 0),
      active_plans: Number(plan.active_plans || 0),
    };
  },
};

export default analyticsRepository;
