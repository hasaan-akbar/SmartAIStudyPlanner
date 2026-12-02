import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Study sessions data-access layer (`study_sessions`) (FR-SESSION-01..02, BR-01, BR-04).
 */
export const sessionRepository = {
  async findByIdForUser(sessionId, userId) {
    const sql = `
      SELECT id, plan_id, user_id, subject_id, task_id, starts_at, ends_at,
             planned_minutes, actual_minutes, status, notes, created_at, updated_at
      FROM study_sessions
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [sessionId, userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findInRangeForUser(_userId, _range) {
    throw ApiError.notImplemented('sessionRepository.findInRangeForUser is awaiting implementation.');
  },

  async findOverlappingForUser(_userId, _startsAt, _endsAt, _excludeSessionId) {
    throw ApiError.notImplemented('sessionRepository.findOverlappingForUser is awaiting implementation.');
  },

  async createForUser(_userId, _sessionData) {
    throw ApiError.notImplemented('sessionRepository.createForUser is awaiting implementation.');
  },

  async updateForUser(_sessionId, _userId, _updates) {
    throw ApiError.notImplemented('sessionRepository.updateForUser is awaiting implementation.');
  },
};

export default sessionRepository;
