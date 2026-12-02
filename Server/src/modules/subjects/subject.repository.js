import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Subjects and topics data-access layer (`subjects`, `topics`) (FR-SUBJ-01..03, BR-01, BR-07).
 * Every query enforces `user_id = ?` ownership isolation.
 */
export const subjectRepository = {
  async findAllByUser(userId) {
    const sql = `
      SELECT id, user_id, name, code, difficulty, target_minutes, color, description, status, created_at, updated_at
      FROM subjects
      WHERE user_id = ?
      ORDER BY created_at DESC
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return rows;
  },

  async findByIdForUser(subjectId, userId) {
    const sql = `
      SELECT id, user_id, name, code, difficulty, target_minutes, color, description, status, created_at, updated_at
      FROM subjects
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [subjectId, userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createForUser(_userId, _subjectData) {
    throw ApiError.notImplemented('subjectRepository.createForUser is awaiting implementation.');
  },

  async updateForUser(_subjectId, _userId, _updates) {
    throw ApiError.notImplemented('subjectRepository.updateForUser is awaiting implementation.');
  },

  async deleteForUser(_subjectId, _userId) {
    throw ApiError.notImplemented('subjectRepository.deleteForUser is awaiting implementation.');
  },

  async findTopicsBySubject(_subjectId, _userId) {
    throw ApiError.notImplemented('subjectRepository.findTopicsBySubject is awaiting implementation.');
  },

  async createTopic(_subjectId, _userId, _topicData) {
    throw ApiError.notImplemented('subjectRepository.createTopic is awaiting implementation.');
  },
};

export default subjectRepository;
