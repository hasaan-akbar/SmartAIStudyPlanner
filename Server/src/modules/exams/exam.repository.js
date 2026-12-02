import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Examinations data-access layer (`exams`) (FR-EXAM-01, BR-01).
 */
export const examRepository = {
  async findByIdForUser(examId, userId) {
    const sql = `
      SELECT id, user_id, subject_id, title, starts_at, importance, location, notes, created_at, updated_at
      FROM exams
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [examId, userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findAllForUser(_userId, _filters) {
    throw ApiError.notImplemented('examRepository.findAllForUser is awaiting implementation.');
  },

  async createForUser(_userId, _examData) {
    throw ApiError.notImplemented('examRepository.createForUser is awaiting implementation.');
  },

  async updateForUser(_examId, _userId, _updates) {
    throw ApiError.notImplemented('examRepository.updateForUser is awaiting implementation.');
  },

  async deleteForUser(_examId, _userId) {
    throw ApiError.notImplemented('examRepository.deleteForUser is awaiting implementation.');
  },
};

export default examRepository;
