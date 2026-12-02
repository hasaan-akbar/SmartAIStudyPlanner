import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Availability data-access layer (`availability_rules`, `availability_exceptions`) (FR-AVAIL-01, BR-01).
 */
export const availabilityRepository = {
  async findRulesByUser(userId) {
    const sql = `
      SELECT id, user_id, weekday, start_time, end_time, is_active
      FROM availability_rules
      WHERE user_id = ?
      ORDER BY weekday ASC, start_time ASC
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return rows;
  },

  async replaceRulesForUser(_userId, _rulesPayload) {
    throw ApiError.notImplemented('availabilityRepository.replaceRulesForUser is awaiting implementation.');
  },

  async findExceptionsByUser(_userId) {
    throw ApiError.notImplemented('availabilityRepository.findExceptionsByUser is awaiting implementation.');
  },

  async createExceptionForUser(_userId, _exceptionData) {
    throw ApiError.notImplemented('availabilityRepository.createExceptionForUser is awaiting implementation.');
  },

  async deleteExceptionForUser(_exceptionId, _userId) {
    throw ApiError.notImplemented('availabilityRepository.deleteExceptionForUser is awaiting implementation.');
  },
};

export default availabilityRepository;
