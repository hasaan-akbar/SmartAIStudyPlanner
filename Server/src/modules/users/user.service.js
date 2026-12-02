import { ApiError } from '../../utils/ApiError.js';
import { userRepository } from './user.repository.js';

/**
 * User profile, preferences, avatar, and account lifecycle service (FR-PROF-01..02, FR-ACCOUNT-01, BR-14).
 */
export const userService = {
  repository: userRepository,

  async getCurrentUser(_userId) {
    // TODO(phase-users): Return authenticated user summary including explicit boolean `onboardingCompleted`.
    throw ApiError.notImplemented('Current user lookup (GET /api/v1/users/me) is awaiting implementation.');
  },

  async getProfile(_userId) {
    throw ApiError.notImplemented('Profile details lookup (GET /api/v1/users/me/profile) is awaiting implementation.');
  },

  async updateProfile(_userId, _payload) {
    throw ApiError.notImplemented('Profile update (PUT /api/v1/users/me/profile) is awaiting implementation.');
  },

  async getPreferences(_userId) {
    throw ApiError.notImplemented('Schedule preferences lookup (GET /api/v1/users/me/preferences) is awaiting implementation.');
  },

  async updatePreferences(_userId, _payload) {
    throw ApiError.notImplemented('Schedule preferences update (PATCH /api/v1/users/me/preferences) is awaiting implementation.');
  },

  async uploadAvatar(_userId, _fileContext) {
    // TODO(phase-users): Validate MIME type (PNG/JPEG/WebP), <= 2 MB limit, store asset, and persist avatar_url.
    throw ApiError.notImplemented('Avatar upload (POST /api/v1/users/me/avatar) is awaiting implementation.');
  },

  async deleteAvatar(_userId) {
    throw ApiError.notImplemented('Avatar removal (DELETE /api/v1/users/me/avatar) is awaiting implementation.');
  },

  async requestAccountDeletion(_userId, _payload) {
    throw ApiError.notImplemented('Account deletion workflow (FR-ACCOUNT-01) is awaiting implementation.');
  },
};

export default userService;
