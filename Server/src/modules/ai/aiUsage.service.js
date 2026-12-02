import { ApiError } from '../../utils/ApiError.js';
import { aiRepository } from './ai.repository.js';

/**
 * Learner AI usage metering and quota reporting service (FR-PLAN-TIER-01, BR-09).
 */
export const aiUsageService = {
  repository: aiRepository,

  async getUserAIUsage(_userId) {
    throw ApiError.notImplemented('AI usage & quota lookup (GET /api/v1/ai/usage) is awaiting implementation.');
  },

  async assertAndReserveQuota(_userId, _featureKey) {
    throw ApiError.notImplemented('aiUsageService.assertAndReserveQuota is awaiting implementation.');
  },
};

export default aiUsageService;
