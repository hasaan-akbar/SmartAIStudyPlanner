import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

const SORT_COLUMN_MAP = Object.freeze({
  starts_at: 'e.starts_at',
  title: 'e.title',
  importance: 'e.importance',
  created_at: 'e.created_at',
  updated_at: 'e.updated_at',
});

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Examinations data-access layer (`exams` joined with owned `subjects` & topic prep counts).
 *
 * Security & Integrity Rules:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strictly scoped to authenticated `user_id = ?` (BR-01).
 * - Allowlisted `ORDER BY` prevents SQL injection in sorting.
 */
export const examRepository = {
  async findByIdForUser(examId, userId, connection = null) {
    const sql = `
      SELECT e.id,
             e.user_id,
             e.subject_id,
             e.title,
             e.starts_at,
             e.importance,
             e.location,
             e.notes,
             e.syllabus_topics_json,
             e.created_at,
             e.updated_at,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color,
             s.status AS subject_status,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = e.subject_id) AS prep_total,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = e.subject_id AND tp.status = 'mastered') AS prep_done
      FROM exams e
      JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
      WHERE e.id = ? AND e.user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [examId, userId], connection);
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

  async findDuplicateExam(
    userId,
    { subjectId, title, calendarDate, excludeId = null },
    connection = null
  ) {
    let sql = `
      SELECT id, title, subject_id, starts_at
      FROM exams
      WHERE user_id = ?
        AND subject_id = ?
        AND LOWER(title) = LOWER(?)
        AND DATE(starts_at) = ?
    `;
    const params = [userId, subjectId, title, calendarDate];

    if (excludeId !== null && excludeId !== undefined) {
      sql += ' AND id <> ?';
      params.push(excludeId);
    }
    sql += ' LIMIT 1';

    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findAllForUser(
    userId,
    {
      range = 'all',
      subjectId = null,
      importance = null,
      dateFrom = null,
      dateTo = null,
      search = null,
      sortBy = 'starts_at',
      sortOrder = 'asc',
      page = 1,
      limit = 50,
      now = new Date(),
    } = {},
    connection = null
  ) {
    const whereClauses = ['e.user_id = ?'];
    const params = [userId];

    if (subjectId !== null && subjectId !== undefined) {
      whereClauses.push('e.subject_id = ?');
      params.push(subjectId);
    }
    if (importance) {
      whereClauses.push('e.importance = ?');
      params.push(importance);
    }

    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
    );
    const startTodaySql = toMySqlUtcDateTime(startOfTodayUtc);

    if (range === 'upcoming') {
      whereClauses.push('e.starts_at >= ?');
      params.push(startTodaySql);
    } else if (range === 'past') {
      whereClauses.push('e.starts_at < ?');
      params.push(startTodaySql);
    } else if (range === '7' || range === '14' || range === '30') {
      const days = Number(range);
      const endRangeUtc = new Date(startOfTodayUtc.getTime() + (days + 1) * 24 * 60 * 60 * 1000 - 1);
      whereClauses.push('e.starts_at >= ? AND e.starts_at <= ?');
      params.push(startTodaySql, toMySqlUtcDateTime(endRangeUtc));
    }

    if (dateFrom) {
      whereClauses.push('e.starts_at >= ?');
      params.push(toMySqlUtcDateTime(dateFrom));
    }
    if (dateTo) {
      whereClauses.push('e.starts_at <= ?');
      params.push(toMySqlUtcDateTime(dateTo));
    }

    if (search) {
      const pattern = `%${search}%`;
      whereClauses.push(
        "(LOWER(e.title) LIKE LOWER(?) OR LOWER(COALESCE(e.location, '')) LIKE LOWER(?) OR LOWER(COALESCE(e.notes, '')) LIKE LOWER(?) OR LOWER(s.name) LIKE LOWER(?) OR LOWER(COALESCE(s.code, '')) LIKE LOWER(?))"
      );
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereSql = whereClauses.join(' AND ');
    const orderColumn = SORT_COLUMN_MAP[sortBy] || 'e.starts_at';
    const orderDirection = sortOrder === 'desc' ? 'DESC' : 'ASC';
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const safeOffset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const countSql = `
      SELECT COUNT(*) AS total
      FROM exams e
      JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
      WHERE ${whereSql}
    `;
    const [countRows] = await runSql(countSql, params, connection);
    const total = Number(countRows?.[0]?.total ?? 0);

    const listSql = `
      SELECT e.id,
             e.user_id,
             e.subject_id,
             e.title,
             e.starts_at,
             e.importance,
             e.location,
             e.notes,
             e.syllabus_topics_json,
             e.created_at,
             e.updated_at,
             s.name AS subject_name,
             s.code AS subject_code,
             s.color AS subject_color,
             s.status AS subject_status,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = e.subject_id) AS prep_total,
             (SELECT COUNT(*) FROM topics tp WHERE tp.subject_id = e.subject_id AND tp.status = 'mastered') AS prep_done
      FROM exams e
      JOIN subjects s ON s.id = e.subject_id AND s.user_id = e.user_id
      WHERE ${whereSql}
      ORDER BY ${orderColumn} ${orderDirection}, e.id ASC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await runSql(listSql, [...params, safeLimit, safeOffset], connection);
    return {
      rows: Array.isArray(rows) ? rows : [],
      total,
    };
  },

  async findOverviewCounts(userId, now = new Date(), connection = null) {
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
    );
    const imminentEndUtc = new Date(startOfTodayUtc.getTime() + 15 * 24 * 60 * 60 * 1000 - 1);
    const startSql = toMySqlUtcDateTime(startOfTodayUtc);
    const imminentEndSql = toMySqlUtcDateTime(imminentEndUtc);

    const sql = `
      SELECT COUNT(*) AS total_count,
             SUM(CASE WHEN starts_at >= ? THEN 1 ELSE 0 END) AS upcoming_count,
             SUM(CASE WHEN starts_at < ? THEN 1 ELSE 0 END) AS past_count,
             SUM(CASE WHEN starts_at >= ? AND starts_at <= ? THEN 1 ELSE 0 END) AS imminent_count
      FROM exams
      WHERE user_id = ?
    `;
    const [rows] = await runSql(
      sql,
      [startSql, startSql, startSql, imminentEndSql, userId],
      connection
    );
    const row = rows?.[0] || {};
    return {
      totalCount: Number(row.total_count ?? 0),
      upcomingCount: Number(row.upcoming_count ?? 0),
      pastCount: Number(row.past_count ?? 0),
      imminentCount: Number(row.imminent_count ?? 0),
    };
  },

  async createForUser(
    userId,
    { subject_id, title, starts_at, importance, location, notes, syllabus_topics },
    connection = null
  ) {
    const sql = `
      INSERT INTO exams (
        user_id, subject_id, title, starts_at, importance, location, notes, syllabus_topics_json
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        subject_id,
        title,
        toMySqlUtcDateTime(starts_at),
        importance,
        location ?? null,
        notes ?? null,
        JSON.stringify(Array.isArray(syllabus_topics) ? syllabus_topics : []),
      ],
      connection
    );
    return this.findByIdForUser(result.insertId, userId, connection);
  },

  async updateForUser(examId, userId, updates, connection = null) {
    const assignments = [];
    const params = [];

    if (updates.subject_id !== undefined) {
      assignments.push('subject_id = ?');
      params.push(updates.subject_id);
    }
    if (updates.title !== undefined) {
      assignments.push('title = ?');
      params.push(updates.title);
    }
    if (updates.starts_at !== undefined) {
      assignments.push('starts_at = ?');
      params.push(
        updates.starts_at instanceof Date ? toMySqlUtcDateTime(updates.starts_at) : updates.starts_at
      );
    }
    if (updates.importance !== undefined) {
      assignments.push('importance = ?');
      params.push(updates.importance);
    }
    if (updates.location !== undefined) {
      assignments.push('location = ?');
      params.push(updates.location);
    }
    if (updates.notes !== undefined) {
      assignments.push('notes = ?');
      params.push(updates.notes);
    }
    if (updates.syllabus_topics !== undefined) {
      assignments.push('syllabus_topics_json = ?');
      params.push(JSON.stringify(updates.syllabus_topics));
    }

    if (assignments.length === 0) {
      return this.findByIdForUser(examId, userId, connection);
    }

    params.push(examId, userId);
    const sql = `
      UPDATE exams
      SET ${assignments.join(', ')}
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findByIdForUser(examId, userId, connection);
  },

  async deleteForUser(examId, userId, connection = null) {
    const sql = `
      DELETE FROM exams
      WHERE id = ? AND user_id = ?
    `;
    const [result] = await runSql(sql, [examId, userId], connection);
    return result?.affectedRows || 0;
  },
};

export default examRepository;
