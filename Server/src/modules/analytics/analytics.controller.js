import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { analyticsService } from './analytics.service.js';

/**
 * HTTP controller for learner dashboard summary and progress analytics endpoints.
 */
export const analyticsController = {
  getDashboardSummary: asyncHandler(async (req, res) => {
    const data = await analyticsService.getDashboardSummary(req.user.id);
    return ApiResponse.ok(res, data, 'Dashboard summary retrieved.');
  }),

  getProgress: asyncHandler(async (req, res) => {
    const data = await analyticsService.getProgressAnalytics(req.user.id, req.query);
    return ApiResponse.ok(res, data, 'Progress analytics retrieved.');
  }),
};

export default analyticsController;
