import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Onboarding data-access layer backed by `user_profiles`.
 */
export const onboardingRepository = {
  async findOnboardingStatus(userId) {
    const sql = `
      SELECT user_id, education_level, institution, program, semester, academic_period,
             daily_study_goal_minutes, onboarding_completed_at
      FROM user_profiles
      WHERE user_id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async upsertAcademicProfile(_userId, _profileData) {
    // TODO(phase-onboarding): Insert or update academic profile fields on `user_profiles`.
    throw ApiError.notImplemented('onboardingRepository.upsertAcademicProfile is awaiting implementation.');
  },

  async markOnboardingCompleted(_userId, _notificationPreferences) {
    throw ApiError.notImplemented('onboardingRepository.markOnboardingCompleted is awaiting implementation.');
  },
};

export default onboardingRepository;
