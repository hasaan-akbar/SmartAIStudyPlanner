import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Availability data-access layer (`availability_rules`, `availability_exceptions`,
 * plus user `timezone` / `time_format` metadata) (FR-AVAIL-01, BR-01, BR-05).
 *
 * Security & Integrity Guarantees:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strictly scoped to authenticated `userId` on every query and mutation.
 * - Supports transactional `connection` injection for atomic schedule updates.
 */
export const availabilityRepository = {
  async findUserAvailabilityMeta(userId, connection = null) {
    const sql = `
      SELECT u.id,
             u.timezone,
             COALESCE(p.time_format, '24h') AS time_format
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findRulesByUser(userId, connection = null) {
    const sql = `
      SELECT id, user_id, weekday, start_time, end_time, max_study_minutes, is_active, created_at, updated_at
      FROM availability_rules
      WHERE user_id = ? AND is_active = 1
      ORDER BY weekday ASC, start_time ASC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async replaceRulesForUser(userId, rules, connection = null) {
    await runSql('DELETE FROM availability_rules WHERE user_id = ?', [userId], connection);

    if (Array.isArray(rules) && rules.length > 0) {
      const insertSql = `
        INSERT INTO availability_rules (user_id, weekday, start_time, end_time, max_study_minutes, is_active)
        VALUES (?, ?, ?, ?, ?, ?)
      `;
      for (const rule of rules) {
        await runSql(
          insertSql,
          [
            userId,
            rule.weekday,
            rule.start_time,
            rule.end_time,
            rule.max_study_minutes ?? null,
            rule.is_active === false ? 0 : 1,
          ],
          connection
        );
      }
    }

    return this.findRulesByUser(userId, connection);
  },

  async updateUserAvailabilityMeta(userId, { timezone, timeFormat }, connection = null) {
    if (timezone) {
      await runSql('UPDATE users SET timezone = ? WHERE id = ?', [timezone, userId], connection);
    }
    if (timeFormat) {
      await runSql('INSERT IGNORE INTO user_profiles (user_id) VALUES (?)', [userId], connection);
      await runSql(
        'UPDATE user_profiles SET time_format = ? WHERE user_id = ?',
        [timeFormat, userId],
        connection
      );
    }
  },

  async findExceptionsByUser(userId, connection = null) {
    const sql = `
      SELECT id, user_id, starts_at, ends_at, exception_type, notes, created_at
      FROM availability_exceptions
      WHERE user_id = ?
      ORDER BY starts_at ASC, id ASC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async replaceExceptionsForUser(userId, exceptions, connection = null) {
    await runSql('DELETE FROM availability_exceptions WHERE user_id = ?', [userId], connection);

    if (Array.isArray(exceptions) && exceptions.length > 0) {
      const insertSql = `
        INSERT INTO availability_exceptions (user_id, starts_at, ends_at, exception_type, notes)
        VALUES (?, ?, ?, ?, ?)
      `;
      for (const ex of exceptions) {
        await runSql(
          insertSql,
          [
            userId,
            toMySqlUtcDateTime(ex.starts_at),
            toMySqlUtcDateTime(ex.ends_at),
            ex.exception_type || 'UNAVAILABLE',
            ex.notes ?? null,
          ],
          connection
        );
      }
    }

    return this.findExceptionsByUser(userId, connection);
  },

  async findOverlappingException(userId, startsAt, endsAt, connection = null) {
    const sql = `
      SELECT id, starts_at, ends_at, notes
      FROM availability_exceptions
      WHERE user_id = ? AND starts_at < ? AND ends_at > ?
      LIMIT 1
    `;
    const [rows] = await runSql(
      sql,
      [userId, toMySqlUtcDateTime(endsAt), toMySqlUtcDateTime(startsAt)],
      connection
    );
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createExceptionForUser(
    userId,
    { starts_at, ends_at, exception_type = 'UNAVAILABLE', notes = null },
    connection = null
  ) {
    const sql = `
      INSERT INTO availability_exceptions (user_id, starts_at, ends_at, exception_type, notes)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [userId, toMySqlUtcDateTime(starts_at), toMySqlUtcDateTime(ends_at), exception_type, notes],
      connection
    );
    const [rows] = await runSql(
      'SELECT id, user_id, starts_at, ends_at, exception_type, notes, created_at FROM availability_exceptions WHERE id = ? AND user_id = ? LIMIT 1',
      [result.insertId, userId],
      connection
    );
    return rows?.[0] || null;
  },

  async deleteExceptionForUser(exceptionId, userId, connection = null) {
    const sql = `
      DELETE FROM availability_exceptions
      WHERE id = ? AND user_id = ?
    `;
    const [result] = await runSql(sql, [exceptionId, userId], connection);
    return result?.affectedRows || 0;
  },
};

export default availabilityRepository;
