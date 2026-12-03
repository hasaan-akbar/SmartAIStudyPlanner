import {
  FEATURE_KEYS,
  PLAN_CODES,
  SUBSCRIPTION_STATUSES,
} from '../../constants/subscriptionPlans.js';
import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

const DEFAULT_FREE_TASK_LIMIT = 50;

const SORT_EXPRESSION_MAP = Object.freeze({
  due_at: 'CASE WHEN t.due_at IS NULL THEN 1 ELSE 0 END ASC, t.due_at',
  priority: "FIELD(t.priority, 'low', 'medium', 'high')",
  status: "FIELD(t.status, 'pending', 'in_progress', 'completed')",
  estimated_minutes: 't.estimated_minutes',
  title: 't.title',
  created_at: 't.created_at',
  updated_at: 't.updated_at',
});

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Tasks and subtasks data-access layer (`tasks`, `task_subtasks`, joined `subjects` & linked `study_sessions`).
 *
 * Security & Integrity Guarantees:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strictly scoped to `user_id = ?` on every read and mutation (BR-01).
 * - Uses `LEFT JOIN subjects` so tasks whose subject was deleted or archived remain accessible.
 */
export const taskRepository = {
  async findByIdForUser(taskId, userId, connection = null) {
    const sql = `
      SELECT t.id,
             t.user_id,
             t.subject_id,
             t.title,
             t.description,
             t.due_at,
             t.priority,
             t.estimated_minutes,
             t.status,
             t.completed_at,
             t.created_at,
             t.updated_at,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color,
             s.status AS subject_status
      FROM tasks t
      LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
      WHERE t.id = ? AND t.user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [taskId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findOwnedSubject(subjectId, userId, connection = null) {
    const sql = `
      SELECT id, user_id, name, code, color, status
      FROM subjects
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [subjectId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findAllForUser(
    userId,
    {
      status = 'all',
      priority = 'all',
      subjectId = null,
      unassignedOnly = false,
      dueFilter = 'all',
      dueFrom = null,
      dueTo = null,
      search = null,
      sortBy = 'due_at',
      sortOrder = 'asc',
      page = 1,
      limit = 50,
      now = new Date(),
    } = {},
    connection = null
  ) {
    const whereClauses = ['t.user_id = ?'];
    const params = [userId];

    if (status && status !== 'all') {
      whereClauses.push('t.status = ?');
      params.push(status);
    }
    if (priority && priority !== 'all') {
      whereClauses.push('t.priority = ?');
      params.push(priority);
    }
    if (unassignedOnly) {
      whereClauses.push('t.subject_id IS NULL');
    } else if (subjectId !== null && subjectId !== undefined) {
      whereClauses.push('t.subject_id = ?');
      params.push(subjectId);
    }

    const nowSql = toMySqlUtcDateTime(now);
    if (dueFilter === 'overdue') {
      whereClauses.push("t.status <> 'completed' AND t.due_at IS NOT NULL AND t.due_at < ?");
      params.push(nowSql);
    } else if (dueFilter === 'today') {
      const startOfDay = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
      );
      const endOfDay = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
      );
      whereClauses.push('t.due_at >= ? AND t.due_at <= ?');
      params.push(toMySqlUtcDateTime(startOfDay), toMySqlUtcDateTime(endOfDay));
    } else if (dueFilter === 'week') {
      const weekEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      whereClauses.push(
        "t.status <> 'completed' AND t.due_at IS NOT NULL AND t.due_at >= ? AND t.due_at <= ?"
      );
      params.push(nowSql, toMySqlUtcDateTime(weekEnd));
    } else if (dueFilter === 'upcoming') {
      whereClauses.push("t.status <> 'completed' AND t.due_at IS NOT NULL AND t.due_at >= ?");
      params.push(nowSql);
    }

    if (dueFrom) {
      whereClauses.push('t.due_at >= ?');
      params.push(toMySqlUtcDateTime(dueFrom));
    }
    if (dueTo) {
      whereClauses.push('t.due_at <= ?');
      params.push(toMySqlUtcDateTime(dueTo));
    }

    if (search) {
      const pattern = `%${search}%`;
      whereClauses.push(
        "(LOWER(t.title) LIKE LOWER(?) OR LOWER(COALESCE(t.description, '')) LIKE LOWER(?) OR LOWER(COALESCE(s.name, '')) LIKE LOWER(?) OR LOWER(COALESCE(s.code, '')) LIKE LOWER(?))"
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereSql = whereClauses.join(' AND ');
    const orderDirection = sortOrder === 'desc' ? 'DESC' : 'ASC';
    const orderExpr = SORT_EXPRESSION_MAP[sortBy] || SORT_EXPRESSION_MAP.due_at;
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const safeOffset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const countSql = `
      SELECT COUNT(*) AS total
      FROM tasks t
      LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
      WHERE ${whereSql}
    `;
    const [countRows] = await runSql(countSql, params, connection);
    const total = Number(countRows?.[0]?.total ?? 0);

    const listSql = `
      SELECT t.id,
             t.user_id,
             t.subject_id,
             t.title,
             t.description,
             t.due_at,
             t.priority,
             t.estimated_minutes,
             t.status,
             t.completed_at,
             t.created_at,
             t.updated_at,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color,
             s.status AS subject_status
      FROM tasks t
      LEFT JOIN subjects s ON s.id = t.subject_id AND s.user_id = t.user_id
      WHERE ${whereSql}
      ORDER BY ${orderExpr} ${orderDirection}, t.id DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await runSql(listSql, [...params, safeLimit, safeOffset], connection);
    return {
      rows: Array.isArray(rows) ? rows : [],
      total,
    };
  },

  async findSummaryForUser(userId, now = new Date(), connection = null) {
    const sql = `
      SELECT COUNT(*) AS total_count,
             SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
             SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_count,
             SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
             SUM(CASE WHEN status <> 'completed' AND due_at IS NOT NULL AND due_at < ? THEN 1 ELSE 0 END) AS overdue_count
      FROM tasks
      WHERE user_id = ?
    `;
    const [rows] = await runSql(sql, [toMySqlUtcDateTime(now), userId], connection);
    const row = rows?.[0] || {};
    const pendingCount = Number(row.pending_count ?? 0);
    const inProgressCount = Number(row.in_progress_count ?? 0);
    const completedCount = Number(row.completed_count ?? 0);
    return {
      totalCount: Number(row.total_count ?? 0),
      activeCount: pendingCount + inProgressCount,
      pendingCount,
      inProgressCount,
      completedCount,
      overdueCount: Number(row.overdue_count ?? 0),
    };
  },

  async countActiveTasksForUser(userId, connection = null) {
    const sql = `
      SELECT COUNT(*) AS active_count
      FROM tasks
      WHERE user_id = ? AND status <> 'completed'
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Number(rows?.[0]?.active_count ?? 0);
  },

  async findTaskQuotaForUser(userId, connection = null) {
    const sql = `
      SELECT sp.code AS plan_code,
             fe.quota_limit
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
        FEATURE_KEYS.MAX_ACTIVE_TASKS,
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
        limit: DEFAULT_FREE_TASK_LIMIT,
      };
    }
    return {
      planCode: row.plan_code || PLAN_CODES.FREE,
      limit: row.quota_limit === null || row.quota_limit === undefined ? null : Number(row.quota_limit),
    };
  },

  async createForUser(
    userId,
    {
      subject_id,
      title,
      description,
      due_at,
      priority,
      estimated_minutes,
      status,
      completed_at = null,
    },
    connection = null
  ) {
    const sql = `
      INSERT INTO tasks (
        user_id, subject_id, title, description, due_at, priority,
        estimated_minutes, status, completed_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        subject_id ?? null,
        title,
        description ?? null,
        due_at ? toMySqlUtcDateTime(due_at) : null,
        priority,
        estimated_minutes,
        status,
        completed_at ? toMySqlUtcDateTime(completed_at) : null,
      ],
      connection
    );
    return this.findByIdForUser(result.insertId, userId, connection);
  },

  async updateForUser(taskId, userId, updates, connection = null) {
    const columnMap = {
      subject_id: 'subject_id',
      title: 'title',
      description: 'description',
      due_at: 'due_at',
      priority: 'priority',
      estimated_minutes: 'estimated_minutes',
      status: 'status',
      completed_at: 'completed_at',
    };

    const assignments = [];
    const params = [];

    for (const [key, column] of Object.entries(columnMap)) {
      if (updates[key] !== undefined) {
        assignments.push(`${column} = ?`);
        const val = updates[key];
        params.push(val instanceof Date ? toMySqlUtcDateTime(val) : val);
      }
    }

    if (assignments.length === 0) {
      return this.findByIdForUser(taskId, userId, connection);
    }

    params.push(taskId, userId);
    const sql = `
      UPDATE tasks
      SET ${assignments.join(', ')}
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findByIdForUser(taskId, userId, connection);
  },

  async updateStatusForUser(taskId, userId, { status, completedAt }, connection = null) {
    const sql = `
      UPDATE tasks
      SET status = ?,
          completed_at = ?
      WHERE id = ? AND user_id = ?
    `;
    await runSql(
      sql,
      [status, completedAt ? toMySqlUtcDateTime(completedAt) : null, taskId, userId],
      connection
    );
    return this.findByIdForUser(taskId, userId, connection);
  },

  async unlinkSessionsForTask(taskId, userId, connection = null) {
    await runSql(
      'UPDATE study_sessions SET task_id = NULL WHERE task_id = ? AND user_id = ?',
      [taskId, userId],
      connection
    );
  },

  async deleteForUser(taskId, userId, connection = null) {
    const sql = `
      DELETE FROM tasks
      WHERE id = ? AND user_id = ?
    `;
    const [result] = await runSql(sql, [taskId, userId], connection);
    return result?.affectedRows || 0;
  },

  // --- Subtasks (`task_subtasks`) ---

  async findSubtasksByTask(taskId, connection = null) {
    const sql = `
      SELECT id, task_id, title, is_completed, sort_order, created_at, updated_at
      FROM task_subtasks
      WHERE task_id = ?
      ORDER BY sort_order ASC, id ASC
    `;
    const [rows] = await runSql(sql, [taskId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findSubtasksByTaskIds(taskIds, connection = null) {
    if (!Array.isArray(taskIds) || taskIds.length === 0) return [];
    const placeholders = taskIds.map(() => '?').join(', ');
    const sql = `
      SELECT id, task_id, title, is_completed, sort_order, created_at, updated_at
      FROM task_subtasks
      WHERE task_id IN (${placeholders})
      ORDER BY task_id ASC, sort_order ASC, id ASC
    `;
    const [rows] = await runSql(sql, taskIds, connection);
    return Array.isArray(rows) ? rows : [];
  },

  async syncSubtasks(taskId, subtasks, connection = null) {
    await runSql('DELETE FROM task_subtasks WHERE task_id = ?', [taskId], connection);

    if (Array.isArray(subtasks) && subtasks.length > 0) {
      const insertSql = `
        INSERT INTO task_subtasks (task_id, title, is_completed, sort_order)
        VALUES (?, ?, ?, ?)
      `;
      for (let idx = 0; idx < subtasks.length; idx += 1) {
        const st = subtasks[idx];
        await runSql(
          insertSql,
          [taskId, st.title, st.is_completed ? 1 : 0, st.sort_order ?? idx],
          connection
        );
      }
    }

    return this.findSubtasksByTask(taskId, connection);
  },

  async toggleSubtask(subtaskId, taskId, isCompleted, connection = null) {
    const sql = `
      UPDATE task_subtasks
      SET is_completed = ?
      WHERE id = ? AND task_id = ?
    `;
    const [result] = await runSql(sql, [isCompleted ? 1 : 0, subtaskId, taskId], connection);
    if (!result?.affectedRows) return null;

    const [rows] = await runSql(
      'SELECT id, task_id, title, is_completed, sort_order, created_at, updated_at FROM task_subtasks WHERE id = ? AND task_id = ? LIMIT 1',
      [subtaskId, taskId],
      connection
    );
    return rows?.[0] || null;
  },

  // --- Linked Study Sessions for Task Detail ---

  async findStudySessionsByTask(taskId, userId, connection = null) {
    const sql = `
      SELECT id, task_id, subject_id, title, starts_at, ends_at, planned_minutes, actual_minutes, status, notes
      FROM study_sessions
      WHERE task_id = ? AND user_id = ?
      ORDER BY starts_at ASC
      LIMIT 30
    `;
    const [rows] = await runSql(sql, [taskId, userId], connection);
    return Array.isArray(rows) ? rows : [];
  },
};

export default taskRepository;
