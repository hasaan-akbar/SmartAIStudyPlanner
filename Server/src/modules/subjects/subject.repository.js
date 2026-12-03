import { FEATURE_KEYS, PLAN_CODES, SUBSCRIPTION_STATUSES } from '../../constants/subscriptionPlans.js';
import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

const SORT_COLUMN_MAP = Object.freeze({
  name: 's.name',
  code: 's.code',
  difficulty: 's.difficulty',
  target_minutes: 's.target_minutes',
  created_at: 's.created_at',
  updated_at: 's.updated_at',
});

const DEFAULT_FREE_SUBJECT_LIMIT = 6;

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Subjects and syllabus topics data-access layer (`subjects`, `topics`, linked counts & overview).
 *
 * Security & Integrity Rules:
 * - 100% parameterized SQL (`?` placeholders) — never interpolating user input.
 * - Strict `user_id = ?` ownership isolation on every query and mutation (BR-01).
 * - Allowlisted `ORDER BY` column mapping prevents SQL injection in sorting.
 */
export const subjectRepository = {
  async findAllByUser(
    userId,
    {
      status = 'all',
      difficulty = null,
      search = null,
      sortBy = 'created_at',
      sortOrder = 'desc',
      page = 1,
      limit = 50,
    } = {},
    connection = null
  ) {
    const whereClauses = ['s.user_id = ?'];
    const params = [userId];

    if (status === 'active' || status === 'archived') {
      whereClauses.push('s.status = ?');
      params.push(status);
    }
    if (difficulty) {
      whereClauses.push('s.difficulty = ?');
      params.push(difficulty);
    }
    if (search) {
      whereClauses.push('(LOWER(s.name) LIKE LOWER(?) OR LOWER(COALESCE(s.code, \'\')) LIKE LOWER(?))');
      const pattern = `%${search}%`;
      params.push(pattern, pattern);
    }

    const whereSql = whereClauses.join(' AND ');
    const orderColumn = SORT_COLUMN_MAP[sortBy] || 's.created_at';
    const orderDirection = sortOrder === 'asc' ? 'ASC' : 'DESC';
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const safeOffset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const countSql = `
      SELECT COUNT(*) AS total
      FROM subjects s
      WHERE ${whereSql}
    `;
    const [countRows] = await runSql(countSql, params, connection);
    const total = Number(countRows?.[0]?.total ?? 0);

    const listSql = `
      SELECT s.id,
             s.user_id,
             s.name,
             s.code,
             s.difficulty,
             s.target_minutes,
             s.color,
             s.description,
             s.status,
             s.archived_at,
             s.created_at,
             s.updated_at,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = s.id) AS topics_total,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = s.id AND tp.status = 'mastered') AS topics_done,
             (SELECT COUNT(*) FROM tasks tk WHERE tk.subject_id = s.id AND tk.user_id = s.user_id) AS tasks_count,
             (SELECT COUNT(*) FROM exams ex WHERE ex.subject_id = s.id AND ex.user_id = s.user_id) AS exams_count,
             (SELECT COUNT(*) FROM study_sessions ss WHERE ss.subject_id = s.id AND ss.user_id = s.user_id) AS sessions_count
      FROM subjects s
      WHERE ${whereSql}
      ORDER BY ${orderColumn} ${orderDirection}, s.id DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await runSql(listSql, [...params, safeLimit, safeOffset], connection);
    return {
      rows: Array.isArray(rows) ? rows : [],
      total,
    };
  },

  async findByIdForUser(subjectId, userId, connection = null) {
    const sql = `
      SELECT s.id,
             s.user_id,
             s.name,
             s.code,
             s.difficulty,
             s.target_minutes,
             s.color,
             s.description,
             s.status,
             s.archived_at,
             s.created_at,
             s.updated_at,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = s.id) AS topics_total,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = s.id AND tp.status = 'mastered') AS topics_done,
             (SELECT COUNT(*) FROM tasks tk WHERE tk.subject_id = s.id AND tk.user_id = s.user_id) AS tasks_count,
             (SELECT COUNT(*) FROM exams ex WHERE ex.subject_id = s.id AND ex.user_id = s.user_id) AS exams_count,
             (SELECT COUNT(*) FROM study_sessions ss WHERE ss.subject_id = s.id AND ss.user_id = s.user_id) AS sessions_count
      FROM subjects s
      WHERE s.id = ? AND s.user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findDuplicateByNameOrCode(userId, { name = null, code = null, excludeId = null }, connection = null) {
    const conditions = [];
    const params = [userId];

    if (name) {
      conditions.push('LOWER(name) = LOWER(?)');
      params.push(name);
    }
    if (code) {
      conditions.push('LOWER(code) = LOWER(?)');
      params.push(code);
    }

    if (conditions.length === 0) return null;

    let sql = `
      SELECT id, name, code, status
      FROM subjects
      WHERE user_id = ? AND (${conditions.join(' OR ')})
    `;

    if (excludeId !== null && excludeId !== undefined) {
      sql += ' AND id <> ?';
      params.push(excludeId);
    }
    sql += ' LIMIT 1';

    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async countActiveByUser(userId, connection = null) {
    const sql = `
      SELECT COUNT(*) AS active_count
      FROM subjects
      WHERE user_id = ? AND status = 'active'
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Number(rows?.[0]?.active_count ?? 0);
  },

  /**
   * Resolves authoritative `max_active_subjects` quota from `subscriptions` + `feature_entitlements`.
   * Returns `{ planCode, limit }` where `limit === null` means unlimited (Premium).
   */
  async findSubjectQuotaForUser(userId, connection = null) {
    const sql = `
      SELECT sp.code AS plan_code,
             fe.quota_limit,
             fe.is_enabled
      FROM subscriptions s
      JOIN subscription_plans sp ON sp.id = s.plan_id
      LEFT JOIN feature_entitlements fe
        ON fe.plan_id = sp.id AND fe.feature_key = ?
      WHERE s.user_id = ?
        AND s.status IN (?, ?)
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT 1
    `;
    const [rows] = await runSql(
      sql,
      [
        FEATURE_KEYS.MAX_ACTIVE_SUBJECTS,
        userId,
        SUBSCRIPTION_STATUSES.ACTIVE,
        SUBSCRIPTION_STATUSES.FREE,
      ],
      connection
    );
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) {
      return {
        planCode: PLAN_CODES.FREE,
        limit: DEFAULT_FREE_SUBJECT_LIMIT,
      };
    }

    return {
      planCode: row.plan_code || PLAN_CODES.FREE,
      limit: row.quota_limit === null || row.quota_limit === undefined ? null : Number(row.quota_limit),
    };
  },

  async createForUser(
    userId,
    { name, code, difficulty, target_minutes, color, description, status, archivedAt = null },
    connection = null
  ) {
    const sql = `
      INSERT INTO subjects (user_id, name, code, difficulty, target_minutes, color, description, status, archived_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        name,
        code ?? null,
        difficulty,
        target_minutes,
        color,
        description ?? null,
        status,
        archivedAt ? toMySqlUtcDateTime(archivedAt) : null,
      ],
      connection
    );
    return this.findByIdForUser(result.insertId, userId, connection);
  },

  async updateForUser(subjectId, userId, updates, connection = null) {
    const columnMap = {
      name: 'name',
      code: 'code',
      difficulty: 'difficulty',
      target_minutes: 'target_minutes',
      color: 'color',
      description: 'description',
      status: 'status',
      archived_at: 'archived_at',
    };

    const assignments = [];
    const params = [];

    for (const [key, column] of Object.entries(columnMap)) {
      if (updates[key] !== undefined) {
        assignments.push(`${column} = ?`);
        params.push(
          key === 'archived_at' && updates[key] instanceof Date
            ? toMySqlUtcDateTime(updates[key])
            : updates[key]
        );
      }
    }

    if (assignments.length === 0) {
      return this.findByIdForUser(subjectId, userId, connection);
    }

    params.push(subjectId, userId);
    const sql = `
      UPDATE subjects
      SET ${assignments.join(', ')}
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findByIdForUser(subjectId, userId, connection);
  },

  async countLinkedRecords(subjectId, userId, connection = null) {
    const sql = `
      SELECT
        (SELECT COUNT(*) FROM exams WHERE subject_id = ? AND user_id = ?) AS exams_count,
        (SELECT COUNT(*) FROM tasks WHERE subject_id = ? AND user_id = ?) AS tasks_count,
        (SELECT COUNT(*) FROM study_sessions WHERE subject_id = ? AND user_id = ?) AS sessions_count,
        (SELECT COUNT(*) FROM topics WHERE subject_id = ?) AS topics_count
    `;
    const [rows] = await runSql(
      sql,
      [subjectId, userId, subjectId, userId, subjectId, userId, subjectId],
      connection
    );
    const row = rows?.[0] || {};
    return {
      examsCount: Number(row.exams_count ?? 0),
      tasksCount: Number(row.tasks_count ?? 0),
      sessionsCount: Number(row.sessions_count ?? 0),
      topicsCount: Number(row.topics_count ?? 0),
    };
  },

  async unlinkTasksAndSessions(subjectId, userId, connection = null) {
    await runSql(
      'UPDATE tasks SET subject_id = NULL WHERE subject_id = ? AND user_id = ?',
      [subjectId, userId],
      connection
    );
    await runSql(
      'UPDATE study_sessions SET subject_id = NULL WHERE subject_id = ? AND user_id = ?',
      [subjectId, userId],
      connection
    );
  },

  async deleteForUser(subjectId, userId, connection = null) {
    const sql = `
      DELETE FROM subjects
      WHERE id = ? AND user_id = ?
    `;
    const [result] = await runSql(sql, [subjectId, userId], connection);
    return result?.affectedRows || 0;
  },

  // --- Subject Overview Related Queries ---

  async findTopicsBySubject(subjectId, userId, connection = null) {
    const sql = `
      SELECT tp.id, tp.subject_id, tp.title, tp.description, tp.mastery_level, tp.status, tp.created_at, tp.updated_at
      FROM topics tp
      JOIN subjects s ON s.id = tp.subject_id
      WHERE tp.subject_id = ? AND s.user_id = ?
      ORDER BY tp.id ASC
    `;
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findTasksBySubject(subjectId, userId, connection = null) {
    const sql = `
      SELECT id, subject_id, title, description, due_at, priority, estimated_minutes, status, completed_at, created_at, updated_at
      FROM tasks
      WHERE subject_id = ? AND user_id = ?
      ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC, id DESC
    `;
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findExamsBySubject(subjectId, userId, connection = null) {
    const sql = `
      SELECT id, subject_id, title, starts_at, importance, location, notes, syllabus_topics_json, created_at
      FROM exams
      WHERE subject_id = ? AND user_id = ?
      ORDER BY starts_at ASC
    `;
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findStudySessionsBySubject(subjectId, userId, connection = null) {
    const sql = `
      SELECT id, subject_id, task_id, title, starts_at, ends_at, planned_minutes, actual_minutes, status, notes, created_at
      FROM study_sessions
      WHERE subject_id = ? AND user_id = ?
      ORDER BY starts_at DESC
      LIMIT 50
    `;
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  // --- Topic Mutations ---

  async createTopic(subjectId, { title, description, mastery_level, status }, connection = null) {
    const sql = `
      INSERT INTO topics (subject_id, title, description, mastery_level, status)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [subjectId, title, description ?? null, mastery_level ?? 0, status || 'not_started'],
      connection
    );
    const [rows] = await runSql(
      'SELECT id, subject_id, title, description, mastery_level, status, created_at, updated_at FROM topics WHERE id = ? LIMIT 1',
      [result.insertId],
      connection
    );
    return rows?.[0] || null;
  },

  async findTopicById(topicId, subjectId, connection = null) {
    const sql = `
      SELECT id, subject_id, title, description, mastery_level, status, created_at, updated_at
      FROM topics
      WHERE id = ? AND subject_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [topicId, subjectId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async updateTopic(topicId, subjectId, updates, connection = null) {
    const allowed = ['title', 'description', 'mastery_level', 'status'];
    const assignments = [];
    const params = [];

    for (const key of allowed) {
      if (updates[key] !== undefined) {
        assignments.push(`${key} = ?`);
        params.push(updates[key]);
      }
    }

    if (assignments.length === 0) {
      return this.findTopicById(topicId, subjectId, connection);
    }

    params.push(topicId, subjectId);
    const sql = `
      UPDATE topics
      SET ${assignments.join(', ')}
      WHERE id = ? AND subject_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findTopicById(topicId, subjectId, connection);
  },

  async deleteTopic(topicId, subjectId, connection = null) {
    const sql = `
      DELETE FROM topics
      WHERE id = ? AND subject_id = ?
    `;
    const [result] = await runSql(sql, [topicId, subjectId], connection);
    return result?.affectedRows || 0;
  },
};

export default subjectRepository;
