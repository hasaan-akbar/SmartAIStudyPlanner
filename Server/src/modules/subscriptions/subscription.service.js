import { ApiError } from '../../utils/ApiError.js';
import { subscriptionRepository } from './subscription.repository.js';

/**
 * Subscriptions & server-side entitlements domain service (FR-PLAN-TIER-01, SRS §8, BR-09).
 *
 * Guarantees:
 * - Plan tiers and quotas are always evaluated server-side from MySQL tables.
 * - Cancellation stops renewal without deleting learner academic records.
 */
export const subscriptionService = {
  repository: subscriptionRepository,

  async listPublicPlanCatalog() {
    throw ApiError.notImplemented('Public subscription plan catalog (GET /api/v1/billing/plans) is awaiting implementation.');
  },

  async getCurrentSubscription(_userId) {
    throw ApiError.notImplemented('Current subscription lookup (GET /api/v1/subscriptions/me) is awaiting implementation.');
  },

  async getUsageAndQuotas(_userId) {
    throw ApiError.notImplemented('Subscription usage & quotas lookup (GET /api/v1/billing/usage) is awaiting implementation.');
  },

  async cancelSubscription(_userId, _payload) {
    throw ApiError.notImplemented('Subscription cancellation (POST /api/v1/subscriptions/cancel) is awaiting implementation.');
  },

  async resumeSubscription(_userId) {
    throw ApiError.notImplemented('Subscription resume (POST /api/v1/subscriptions/resume) is awaiting implementation.');
  },
};

export default subscriptionService;
