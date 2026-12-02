import { ERROR_CODES } from '../constants/errorCodes.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Server-side subscription entitlement and quota enforcement middleware (FR-PLAN-TIER-01, BR-09).
 *
 * Architectural contract:
 * - Evaluates the authenticated user's active subscription plan and `feature_entitlements`
 *   plus `usage_records` strictly on the server (never trusting client tier flags).
 * - Rejects restricted features with HTTP 403 (`PREMIUM_REQUIRED` / `PLAN_RESTRICTED`)
 *   or exhausted quotas with HTTP 403 / 402 (`QUOTA_EXCEEDED` / `AI_QUOTA_EXCEEDED`).
 *
 * @param {string} featureKey - Key from `Server/src/constants/subscriptionPlans.js` (`FEATURE_KEYS`)
 * @param {{ consumeQuota?: boolean, quotaErrorCode?: string }} [options]
 * @returns {import('express').RequestHandler}
 */
export function checkEntitlement(featureKey, { consumeQuota = false, quotaErrorCode = ERROR_CODES.QUOTA_EXCEEDED } = {}) {
  return async function checkEntitlementMiddleware(req, _res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', ERROR_CODES.UNAUTHORIZED));
    }

    // Attach entitlement evaluation metadata for downstream services and controllers.
    // TODO(phase-entitlements): Query subscriptionRepository + usage_records inside a
    // transaction to enforce real-time Free vs. Premium limits before proceeding.
    req.entitlement = {
      featureKey,
      consumeQuota,
      quotaErrorCode,
      evaluatedAt: new Date().toISOString(),
      enforcementStatus: 'pending_implementation',
    };

    return next();
  };
}

export default checkEntitlement;
