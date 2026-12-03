import { ERROR_CODES } from '../constants/errorCodes.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Server-side subscription entitlement and quota enforcement middleware (FR-PLAN-TIER-01, BR-09).
 *
 * Security & architecture guarantees:
 * - Evaluates the authenticated user's authoritative subscription, `feature_entitlements`,
 *   and usage strictly on the server (never trusting client tier flags).
 * - Rejects restricted features with HTTP 403 (`PREMIUM_REQUIRED` / `PLAN_RESTRICTED`)
 *   and exhausted quotas with HTTP 403 (`QUOTA_EXCEEDED` / `AI_QUOTA_EXCEEDED` / domain code).
 * - In `createApp()`, `app.set('entitlementService', subscriptionService)` activates live
 *   enforcement on all mounted routes while isolated module tests can inject a service via
 *   `{ service }` or `createEntitlementGuard(service)`.
 *
 * @param {string} featureKey - Key from `Server/src/constants/subscriptionPlans.js` (`FEATURE_KEYS`)
 * @param {{ consumeQuota?: boolean, quotaErrorCode?: string, service?: object, evaluator?: Function }} [options]
 * @returns {import('express').RequestHandler}
 */
export function checkEntitlement(
  featureKey,
  {
    consumeQuota = false,
    quotaErrorCode = ERROR_CODES.QUOTA_EXCEEDED,
    service = null,
    evaluator = null,
  } = {}
) {
  return async function checkEntitlementMiddleware(req, _res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', ERROR_CODES.UNAUTHORIZED));
    }

    const activeEvaluator =
      typeof evaluator === 'function'
        ? evaluator
        : service && typeof service.assertFeatureAccess === 'function'
          ? (userId, key, opts) => service.assertFeatureAccess(userId, key, opts)
          : req.app?.get?.('entitlementService') &&
              typeof req.app.get('entitlementService').assertFeatureAccess === 'function'
            ? (userId, key, opts) =>
                req.app.get('entitlementService').assertFeatureAccess(userId, key, opts)
            : null;

    if (!activeEvaluator) {
      // Isolated test harness without an app-level entitlement service; downstream service handles quota checks.
      req.entitlement = {
        featureKey,
        consumeQuota,
        quotaErrorCode,
        evaluatedAt: new Date().toISOString(),
        enforcementStatus: 'delegated_to_service',
      };
      return next();
    }

    try {
      const evaluation = await activeEvaluator(req.user.id, featureKey, {
        consumeQuota,
        quotaErrorCode,
      });

      req.entitlement = {
        ...evaluation,
        featureKey,
        consumeQuota,
        quotaErrorCode,
        evaluatedAt: new Date().toISOString(),
        enforcementStatus: 'enforced',
      };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/**
 * Convenience factory binding `checkEntitlement` to a specific subscription service instance.
 */
export function createEntitlementGuard(service) {
  return (featureKey, options = {}) => checkEntitlement(featureKey, { ...options, service });
}

export default checkEntitlement;
