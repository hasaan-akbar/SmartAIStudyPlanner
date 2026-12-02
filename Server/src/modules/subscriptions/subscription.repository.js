import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Subscription plans, user subscriptions, entitlements, and usage repository
 * (`subscription_plans`, `subscriptions`, `feature_entitlements`, `usage_records`).
 */
export const subscriptionRepository = {
  async findActivePlans() {
    const sql = `
      SELECT id, code, name, price, currency, billing_interval, is_active
      FROM subscription_plans
      WHERE is_active = 1
      ORDER BY price ASC
    `;
    const [rows] = await executeQuery(sql);
    return rows;
  },

  async findCurrentSubscriptionForUser(userId) {
    const sql = `
      SELECT s.id, s.user_id, s.plan_id, s.status, s.starts_at, s.ends_at,
             s.provider_reference, s.cancel_at_period_end, p.code AS plan_code, p.name AS plan_name
      FROM subscriptions s
      INNER JOIN subscription_plans p ON p.id = s.plan_id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findEntitlementsByPlanId(_planId) {
    throw ApiError.notImplemented('subscriptionRepository.findEntitlementsByPlanId is awaiting implementation.');
  },

  async getUsageSummaryForUser(_userId) {
    throw ApiError.notImplemented('subscriptionRepository.getUsageSummaryForUser is awaiting implementation.');
  },

  async updateCancellationState(_subscriptionId, _userId, _cancelAtPeriodEnd) {
    throw ApiError.notImplemented('subscriptionRepository.updateCancellationState is awaiting implementation.');
  },
};

export default subscriptionRepository;
