import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { analyticsService } from './analytics.service.js';

/**
 * Factory for the Progress Analytics HTTP controller (injectable service for tests).
 */
export function createAnalyticsController(service = analyticsService) {
  return {
    getDashboardSummary: asyncHandler(async (req, res) => {
      const data = await service.getDashboardSummary(req.user.id);
      return ApiResponse.ok(res, data, 'Dashboard summary retrieved.');
    }),

    getProgress: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await service.getProgressAnalytics(req.user.id, query);
      return ApiResponse.ok(res, data, 'Progress analytics retrieved.');
    }),
  };
}

export const analyticsController = createAnalyticsController();

export default analyticsController;
