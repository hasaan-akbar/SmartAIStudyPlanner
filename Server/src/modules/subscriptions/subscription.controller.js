import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { subscriptionService as defaultSubscriptionService } from './subscription.service.js';

/**
 * Factory creating the HTTP controller for subscription overview, catalog, renewal, and usage endpoints.
 */
export function createSubscriptionController(service = defaultSubscriptionService) {
  return {
    listPlans: asyncHandler(async (_req, res) => {
      const data = await service.listPublicPlanCatalog();
      return ApiResponse.ok(res, data, 'Subscription plans retrieved.');
    }),

    getMine: asyncHandler(async (req, res) => {
      const data = await service.getCurrentSubscription(req.user.id);
      return ApiResponse.ok(res, data, 'Current subscription retrieved.');
    }),

    getUsage: asyncHandler(async (req, res) => {
      const data = await service.getUsageAndQuotas(req.user.id);
      return ApiResponse.ok(res, data, 'Usage and quota summary retrieved.');
    }),

    cancel: asyncHandler(async (req, res) => {
      const data = await service.cancelSubscription(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.ok(res, data, 'Subscription cancellation scheduled.');
    }),

    resume: asyncHandler(async (req, res) => {
      const data = await service.resumeSubscription(req.user.id);
      return ApiResponse.ok(res, data, 'Subscription renewal resumed.');
    }),
  };
}

export const subscriptionController = createSubscriptionController();

export default subscriptionController;
