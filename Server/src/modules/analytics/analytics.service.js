import { ApiError } from '../../utils/ApiError.js';
import { analyticsRepository } from './analytics.repository.js';

/**
 * Dashboard summary and persisted-data progress analytics service (FR-DASH-01, FR-DASH-02).
 * Always discloses the exact date range evaluated and never fabricates metrics.
 */
export const analyticsService = {
  repository: analyticsRepository,

  async getDashboardSummary(_userId) {
    throw ApiError.notImplemented('Dashboard summary (GET /api/v1/dashboard/summary) is awaiting implementation.');
  },

  async getProgressAnalytics(_userId, _query) {
    throw ApiError.notImplemented('Progress analytics (GET /api/v1/analytics/progress) is awaiting implementation.');
  },
};

export default analyticsService;
