import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Support requests data-access layer sharing the canonical `support_requests` table
 * with the Admin Support Triage module (`Server/src/modules/admin/`).
 *
 * Privacy rule: Learner-facing queries NEVER select `internal_note` or `triage_notes_json`.
 */
export const supportRepository = {
  async findByIdempotencyKey(idempotencyKey, connection = null) {
    if (!idempotencyKey) return null;
    const [rows] = await runSql(
      `SELECT id, user_id, full_name, email, category, subject, message, status, created_at, updated_at
       FROM support_requests
       WHERE idempotency_key = ?
       LIMIT 1`,
      [idempotencyKey],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findRecentDuplicateSubmission({ email, subject, sinceUtc }, connection = null) {
    const [rows] = await runSql(
      `SELECT id, user_id, full_name, email, category, subject, message, status, created_at, updated_at
       FROM support_requests
       WHERE email = ?
         AND subject = ?
         AND created_at >= ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [email, subject, toMySqlUtcDateTime(sinceUtc)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async createSupportRequest(
    { userId = null, idempotencyKey = null, fullName, email, category, subject, message },
    connection = null
  ) {
    try {
      const [result] = await runSql(
        `INSERT INTO support_requests (
           user_id,
           idempotency_key,
           full_name,
           email,
           category,
           subject,
           message,
           status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN')`,
        [userId, idempotencyKey, fullName, email, category, subject, message],
        connection
      );
      const [rows] = await runSql(
        `SELECT id, user_id, full_name, email, category, subject, message, status, created_at, updated_at
         FROM support_requests
         WHERE id = ?
         LIMIT 1`,
        [result.insertId],
        connection
      );
      return { created: true, duplicate: false, row: rows?.[0] || null };
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY' && idempotencyKey) {
        const existing = await this.findByIdempotencyKey(idempotencyKey, connection);
        return { created: false, duplicate: true, row: existing };
      }
      throw error;
    }
  },

  async listForUser(userId, { page = 1, limit = 10, status = 'ALL' } = {}, connection = null) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['user_id = ?'];
    const params = [userId];

    if (status && status !== 'ALL') {
      where.push('status = ?');
      params.push(status);
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows]] = await Promise.all([
      runSql(
        `SELECT id, user_id, full_name, email, category, subject, message, status, created_at, updated_at
         FROM support_requests
         WHERE ${whereSql}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(id) AS total
         FROM support_requests
         WHERE ${whereSql}`,
        params,
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      page: safePage,
      limit: safeLimit,
    };
  },

  async findByIdForUser(ticketId, userId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, user_id, full_name, email, category, subject, message, status, created_at, updated_at
       FROM support_requests
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [Number(ticketId), Number(userId)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },
};

export default supportRepository;
