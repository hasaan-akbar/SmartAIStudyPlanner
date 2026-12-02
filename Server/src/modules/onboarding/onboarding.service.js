import { ApiError } from '../../utils/ApiError.js';
import { onboardingRepository } from './onboarding.repository.js';

/**
 * Onboarding workflow service coordinating academic profile, initial goals, and completion state.
 */
export const onboardingService = {
  repository: onboardingRepository,

  async getStatus(_userId) {
    throw ApiError.notImplemented('Onboarding status lookup (GET /api/v1/onboarding/status) is awaiting implementation.');
  },

  async startOnboarding(_userId) {
    throw ApiError.notImplemented('Onboarding start (POST /api/v1/onboarding/start) is awaiting implementation.');
  },

  async skipOnboarding(_userId) {
    throw ApiError.notImplemented('Onboarding skip (POST /api/v1/onboarding/skip) is awaiting implementation.');
  },

  async getAcademicProfile(_userId) {
    throw ApiError.notImplemented('Academic profile lookup (GET /api/v1/onboarding/academic-profile) is awaiting implementation.');
  },

  async saveAcademicProfile(_userId, _payload) {
    throw ApiError.notImplemented('Academic profile save (PUT /api/v1/onboarding/academic-profile) is awaiting implementation.');
  },

  async completeOnboarding(_userId, _payload) {
    throw ApiError.notImplemented('Onboarding completion (POST /api/v1/onboarding/complete) is awaiting implementation.');
  },
};

export default onboardingService;
