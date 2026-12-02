import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Study plans data-access layer (`study_plans`, `study_sessions`) (FR-PLAN-01..05, BR-01, BR-08).
 */
export const plannerRepository = {
  async findPlansByUser(userId) {
    const sql = `
      SELECT id, user_id, title, status, generation_source, version_no,
             planning_start_date, planning_end_date, generated_at, created_at
      FROM study_plans
      WHERE user_id = ?
      ORDER BY created_at DESC
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return rows;
  },

  async findPlanByIdForUser(planId, userId) {
    const sql = `
      SELECT id, user_id, title, status, generation_source, version_no,
             planning_start_date, planning_end_date, metadata_json, generated_at, created_at
      FROM study_plans
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [planId, userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createPlanWithSessions(_userId, _planData, _sessions, _connection) {
    throw ApiError.notImplemented('plannerRepository.createPlanWithSessions is awaiting implementation.');
  },

  async updatePlanStatusAndSessions(_planId, _userId, _updates, _connection) {
    throw ApiError.notImplemented('plannerRepository.updatePlanStatusAndSessions is awaiting implementation.');
  },

  async deletePlanForUser(_planId, _userId) {
    throw ApiError.notImplemented('plannerRepository.deletePlanForUser is awaiting implementation.');
  },
};

export default plannerRepository;
