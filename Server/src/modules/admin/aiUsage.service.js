import { ApiError } from '../../utils/ApiError.js';
import { adminRepository } from './admin.repository.js';

/**
 * Admin platform-wide AI usage, latency, and error monitoring service (FR-ADMIN-04).
 * Never exposes prompt secrets or provider API keys.
 */
export const adminAIUsageService = {
  repository: adminRepository,

  async listAILogs(_query) {
    throw ApiError.notImplemented('Admin AI usage & error logs (GET /api/v1/admin/ai-logs) is awaiting implementation.');
  },

  async getAILogById(_requestId) {
    throw ApiError.notImplemented('Admin AI log detail (GET /api/v1/admin/ai-logs/:requestId) is awaiting implementation.');
  },
};

export default adminAIUsageService;
