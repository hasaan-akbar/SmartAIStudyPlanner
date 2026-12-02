import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { subscriptionService } from './subscription.service.js';

/**
 * HTTP controller for subscription overview, catalog, renewal, and usage endpoints.
 */
export const subscriptionController = {
  listPlans: asyncHandler(async (_req, res) => {
    const data = await subscriptionService.listPublicPlanCatalog();
    return ApiResponse.ok(res, data, 'Subscription plans retrieved.');
  }),

  getMine: asyncHandler(async (req, res) => {
    const data = await subscriptionService.getCurrentSubscription(req.user.id);
    return ApiResponse.ok(res, data, 'Current subscription retrieved.');
  }),

  getUsage: asyncHandler(async (req, res) => {
    const data = await subscriptionService.getUsageAndQuotas(req.user.id);
    return ApiResponse.ok(res, data, 'Usage and quota summary retrieved.');
  }),

  cancel: asyncHandler(async (req, res) => {
    const data = await subscriptionService.cancelSubscription(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Subscription cancellation scheduled.');
  }),

  resume: asyncHandler(async (req, res) => {
    const data = await subscriptionService.resumeSubscription(req.user.id);
    return ApiResponse.ok(res, data, 'Subscription renewal resumed.');
  }),
};

export default subscriptionController;
