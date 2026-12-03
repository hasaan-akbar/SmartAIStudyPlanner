import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Subscription plans, user subscriptions, entitlements, and usage repository
 * (`subscription_plans`, `subscriptions`, `feature_entitlements`, `usage_records`).
 */
export const subscriptionRepository = {
  async findActivePlans(connection = null) {
    const [plans] = await runSql(
      `SELECT id, code, name, price, currency, billing_interval, is_active
       FROM subscription_plans
       WHERE is_active = 1
       ORDER BY price ASC, id ASC`,
      [],
      connection
    );
    return Array.isArray(plans) ? plans : [];
  },

  async findPlanByCode(planCode, connection = null) {
    const [rows] = await runSql(
      `SELECT id, code, name, price, currency, billing_interval, is_active
       FROM subscription_plans
       WHERE code = ?
       LIMIT 1`,
      [planCode],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findEntitlementsByPlanIds(planIds = [], connection = null) {
    if (!Array.isArray(planIds) || planIds.length === 0) return [];
    const placeholders = planIds.map(() => '?').join(', ');
    const [rows] = await runSql(
      `SELECT id, plan_id, feature_key, quota_limit, quota_period, is_enabled
       FROM feature_entitlements
       WHERE plan_id IN (${placeholders})
       ORDER BY plan_id ASC, feature_key ASC`,
      planIds,
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async findEntitlementsByPlanId(planId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, plan_id, feature_key, quota_limit, quota_period, is_enabled
       FROM feature_entitlements
       WHERE plan_id = ?
       ORDER BY feature_key ASC`,
      [planId],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async findCurrentSubscriptionForUser(userId, connection = null) {
    const [rows] = await runSql(
      `SELECT
         s.id,
         s.user_id,
         s.plan_id,
         s.status,
         s.starts_at,
         s.ends_at,
         s.provider_reference,
         s.provider_customer_id,
         s.cancel_at_period_end,
         s.cancelled_at,
         s.cancellation_reason,
         s.cancellation_feedback,
         s.created_at,
         s.updated_at,
         p.code AS plan_code,
         p.name AS plan_name,
         p.price AS plan_price,
         p.currency AS plan_currency,
         p.billing_interval AS plan_billing_interval
       FROM subscriptions s
       INNER JOIN subscription_plans p ON p.id = s.plan_id
       WHERE s.user_id = ?
       ORDER BY
         CASE s.status
           WHEN 'ACTIVE' THEN 1
           WHEN 'PAST_DUE' THEN 2
           WHEN 'CANCELLED' THEN 3
           WHEN 'SUSPENDED' THEN 4
           WHEN 'PENDING' THEN 5
           WHEN 'EXPIRED' THEN 6
           WHEN 'REFUNDED' THEN 7
           ELSE 8
         END ASC,
         s.updated_at DESC,
         s.id DESC
       LIMIT 1`,
      [userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findUserById(userId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, email, full_name
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async updateCancellationState(
    subscriptionId,
    userId,
    { status, cancelAtPeriodEnd, cancelledAt = null, reason = null, feedback = null },
    connection = null
  ) {
    const [result] = await runSql(
      `UPDATE subscriptions
       SET status = ?,
           cancel_at_period_end = ?,
           cancelled_at = ?,
           cancellation_reason = ?,
           cancellation_feedback = ?,
           updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ? AND user_id = ?`,
      [
        status,
        cancelAtPeriodEnd ? 1 : 0,
        cancelledAt ? toMySqlUtcDateTime(cancelledAt) : null,
        reason,
        feedback,
        subscriptionId,
        userId,
      ],
      connection
    );
    if (!result || result.affectedRows === 0) return null;
    return this.findCurrentSubscriptionForUser(userId, connection);
  },

  async countFeatureUsageInWindow(userId, featureKey, periodStart, periodEnd, connection = null) {
    const [rows] = await runSql(
      `SELECT COALESCE(SUM(quantity), 0) AS total_used
       FROM usage_records
       WHERE user_id = ?
         AND feature_key = ?
         AND period_start >= ?
         AND period_end <= ?`,
      [userId, featureKey, toMySqlUtcDateTime(periodStart), toMySqlUtcDateTime(periodEnd)],
      connection
    );
    return Number(rows?.[0]?.total_used || 0);
  },

  async countActiveWorkspaceResources(userId, connection = null) {
    const [[subjRows], [taskRows]] = await Promise.all([
      runSql(
        `SELECT COUNT(id) AS cnt
         FROM subjects
         WHERE user_id = ? AND status = 'active'`,
        [userId],
        connection
      ),
      runSql(
        `SELECT COUNT(id) AS cnt
         FROM tasks
         WHERE user_id = ? AND status IN ('pending', 'in_progress')`,
        [userId],
        connection
      ),
    ]);
    return {
      activeSubjects: Number(subjRows?.[0]?.cnt || 0),
      activeTasks: Number(taskRows?.[0]?.cnt || 0),
    };
  },
};

export default subscriptionRepository;
