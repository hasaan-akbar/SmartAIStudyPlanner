import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * User & academic profile repository (`users`, `user_profiles`) (FR-PROF-01..02, FR-ACCOUNT-01).
 * Strictly scopes all reads and writes by authenticated `userId` (BR-01).
 */
export const userRepository = {
  async findById(userId) {
    const sql = `
      SELECT u.id, u.name, u.email, u.role, u.email_verified_at, u.account_status, u.timezone, u.created_at,
             p.avatar_url, p.education_level, p.institution, p.program, p.semester, p.daily_study_goal_minutes,
             p.onboarding_completed_at
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async updateProfile(_userId, _profileData) {
    // TODO(phase-users): Update `users` and `user_profiles` inside a transaction.
    throw ApiError.notImplemented('userRepository.updateProfile is awaiting implementation.');
  },

  async findPreferences(_userId) {
    throw ApiError.notImplemented('userRepository.findPreferences is awaiting implementation.');
  },

  async updatePreferences(_userId, _preferences) {
    throw ApiError.notImplemented('userRepository.updatePreferences is awaiting implementation.');
  },

  async updateAvatarUrl(_userId, _avatarUrl) {
    throw ApiError.notImplemented('userRepository.updateAvatarUrl is awaiting implementation.');
  },

  async createDeletionRequest(_userId, _metadata) {
    throw ApiError.notImplemented('userRepository.createDeletionRequest is awaiting implementation.');
  },
};

export default userRepository;
