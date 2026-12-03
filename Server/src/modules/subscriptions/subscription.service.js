import { ERROR_CODES } from '../../constants/errorCodes.js';
import {
  DEFAULT_PLAN_DEFINITIONS,
  FEATURE_KEYS,
  PLAN_CODES,
  QUOTA_PERIODS,
  SUBSCRIPTION_STATUSES,
} from '../../constants/subscriptionPlans.js';
import { paymentProvider as defaultPaymentProvider } from '../../providers/payment/configuredPaymentProvider.js';
import { ApiError } from '../../utils/ApiError.js';
import { aiUsageService as defaultAIUsageService, resolveQuotaPeriodWindow } from '../ai/aiUsage.service.js';
import { subscriptionRepository as defaultSubscriptionRepository } from './subscription.repository.js';

const PREMIUM_PLAN_CODES = new Set([PLAN_CODES.PREMIUM_MONTHLY, PLAN_CODES.PREMIUM_ANNUAL]);

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function isPaidPlanCode(planCode) {
  const code = String(planCode || '').trim().toLowerCase();
  return PREMIUM_PLAN_CODES.has(code) || code.includes('premium') || code.includes('pro');
}

function buildLimitsMap(entitlements = []) {
  const byKey = new Map(entitlements.map((e) => [String(e.feature_key), e]));
  const readLimit = (key) => {
    const row = byKey.get(key);
    if (!row) return null;
    if (row.quota_limit === null || row.quota_limit === undefined) return null;
    return Number(row.quota_limit);
  };

  return {
    max_active_subjects: readLimit(FEATURE_KEYS.MAX_ACTIVE_SUBJECTS),
    max_active_tasks: readLimit(FEATURE_KEYS.MAX_ACTIVE_TASKS),
    ai_generations_per_week: readLimit(FEATURE_KEYS.AI_PLAN_GENERATION),
    ai_assistant_prompts_per_month: readLimit(FEATURE_KEYS.AI_STUDY_ASSISTANT),
    history_window_days: readLimit(FEATURE_KEYS.EXTENDED_PLAN_HISTORY),
  };
}

function buildEntitlementsSummary(entitlements = [], isPremium = false) {
  const limits = buildLimitsMap(entitlements);
  return {
    ai_planning:
      limits.ai_generations_per_week !== null
        ? `Up to ${limits.ai_generations_per_week} AI plan generations / week`
        : isPremium
          ? 'Expanded AI plan generations & priority rebalancing'
          : 'Standard AI plan generation quota',
    subjects_tasks_quota:
      limits.max_active_subjects !== null
        ? `Up to ${limits.max_active_subjects} active subjects`
        : isPremium
          ? 'Expanded Premium subject & task capacity'
          : 'Standard active subjects & tasks quota',
    history_window:
      limits.history_window_days !== null
        ? `Last ${limits.history_window_days} days`
        : isPremium
          ? 'Extended full-term & multi-semester archive'
          : 'Recent plan & session history window',
    analytics_exports: isPremium
      ? 'Subject breakdown, planned vs. actual & data exports'
      : 'Essential weekly hours & task summary',
  };
}

/**
 * Evaluates effective subscription status accounting for period expiration (`ends_at < now`).
 */
export function resolveEffectiveSubscriptionState(subRow, now = new Date()) {
  if (!subRow) {
    return {
      status: SUBSCRIPTION_STATUSES.FREE,
      isPremium: false,
      isExpiredByTime: false,
    };
  }

  let status = String(subRow.status || SUBSCRIPTION_STATUSES.FREE).toUpperCase();
  const endsAtMs = subRow.ends_at ? new Date(subRow.ends_at).getTime() : null;
  const isExpiredByTime =
    endsAtMs !== null &&
    Number.isFinite(endsAtMs) &&
    endsAtMs < now.getTime() &&
    (status === SUBSCRIPTION_STATUSES.ACTIVE ||
      status === SUBSCRIPTION_STATUSES.CANCELLED ||
      status === SUBSCRIPTION_STATUSES.PAST_DUE);

  if (isExpiredByTime) {
    status = SUBSCRIPTION_STATUSES.EXPIRED;
  }

  const paidStatusActive =
    status === SUBSCRIPTION_STATUSES.ACTIVE ||
    status === SUBSCRIPTION_STATUSES.PAST_DUE ||
    status === SUBSCRIPTION_STATUSES.CANCELLED;

  const isPremium = paidStatusActive && isPaidPlanCode(subRow.plan_code);

  return {
    status,
    isPremium,
    isExpiredByTime,
  };
}

/**
 * Factory creating the Subscriptions & server-side entitlements domain service
 * (FR-PLAN-TIER-01, SRS §8, BR-09).
 */
export function createSubscriptionService({
  repository = defaultSubscriptionRepository,
  usageService = defaultAIUsageService,
  paymentProvider = defaultPaymentProvider,
  nowProvider = () => new Date(),
} = {}) {
  async function loadEffectivePlanAndEntitlements(userId, connection = null) {
    const now = nowProvider();
    const subRow = await repository.findCurrentSubscriptionForUser(userId, connection);
    const { status, isPremium } = resolveEffectiveSubscriptionState(subRow, now);

    let effectivePlan = null;
    let entitlements = [];

    if (subRow && isPremium) {
      effectivePlan = {
        id: Number(subRow.plan_id),
        code: subRow.plan_code,
        name: subRow.plan_name,
        price: Number(subRow.plan_price ?? 0),
        currency: subRow.plan_currency || 'USD',
        billing_interval: subRow.plan_billing_interval || 'monthly',
      };
      entitlements = await repository.findEntitlementsByPlanId(subRow.plan_id, connection);
    } else {
      const freePlan = await repository.findPlanByCode(PLAN_CODES.FREE, connection);
      if (freePlan) {
        effectivePlan = {
          id: Number(freePlan.id),
          code: freePlan.code,
          name: freePlan.name,
          price: Number(freePlan.price ?? 0),
          currency: freePlan.currency || 'USD',
          billing_interval: freePlan.billing_interval || 'monthly',
        };
        entitlements = await repository.findEntitlementsByPlanId(freePlan.id, connection);
      } else {
        effectivePlan = {
          id: null,
          code: PLAN_CODES.FREE,
          name: DEFAULT_PLAN_DEFINITIONS[PLAN_CODES.FREE].name,
          price: 0,
          currency: 'USD',
          billing_interval: 'monthly',
        };
      }
    }

    return {
      now,
      subRow,
      status,
      isPremium,
      effectivePlan,
      entitlements,
    };
  }

  return {
    repository,
    paymentProvider,

    /**
     * GET /api/v1/billing/plans & GET /api/v1/subscriptions/plans
     * Returns authoritative server-side plans, prices, intervals, and feature entitlements.
     */
    async listPublicPlanCatalog() {
      const dbPlans = await repository.findActivePlans();
      const planIds = dbPlans.map((p) => Number(p.id)).filter(Number.isFinite);
      const allEntitlements =
        planIds.length > 0 ? await repository.findEntitlementsByPlanIds(planIds) : [];

      const entByPlanId = new Map();
      for (const ent of allEntitlements) {
        const pid = Number(ent.plan_id);
        if (!entByPlanId.has(pid)) entByPlanId.set(pid, []);
        entByPlanId.get(pid).push(ent);
      }

      const sourcePlans =
        dbPlans.length > 0
          ? dbPlans
          : Object.values(DEFAULT_PLAN_DEFINITIONS).map((def) => ({
              id: null,
              code: def.code,
              name: def.name,
              price: def.price,
              currency: def.currency,
              billing_interval: def.billingInterval,
              is_active: def.isActive ? 1 : 0,
            }));

      const plans = sourcePlans.map((plan) => {
        const ents = plan.id ? entByPlanId.get(Number(plan.id)) || [] : [];
        const priceMajor = Number(plan.price ?? 0);
        const amountCents = Math.round(priceMajor * 100);
        return {
          id: plan.id !== null && plan.id !== undefined ? Number(plan.id) : null,
          plan_code: plan.code,
          code: plan.code,
          name: plan.name,
          price: priceMajor,
          amount_cents: amountCents,
          currency: String(plan.currency || 'USD').toUpperCase(),
          billing_cycle: plan.billing_interval,
          billing_interval: plan.billing_interval,
          is_active: Boolean(plan.is_active),
          limits: buildLimitsMap(ents),
          entitlements: ents.map((e) => ({
            feature_key: e.feature_key,
            quota_limit: e.quota_limit === null || e.quota_limit === undefined ? null : Number(e.quota_limit),
            quota_period: e.quota_period,
            is_enabled: Boolean(e.is_enabled),
          })),
        };
      });

      return {
        plans,
        provider_configured:
          typeof paymentProvider?.isConfigured === 'function'
            ? Boolean(paymentProvider.isConfigured())
            : false,
        provider_name: paymentProvider?.providerName || 'unconfigured',
      };
    },

    /**
     * GET /api/v1/subscriptions/me
     * Returns authoritative current subscription state, renewal info, capabilities, and entitlements.
     */
    async getCurrentSubscription(userId) {
      const { subRow, status, isPremium, effectivePlan, entitlements } =
        await loadEffectivePlanAndEntitlements(userId);

      const hasPaidRecord = Boolean(subRow && isPaidPlanCode(subRow.plan_code));
      const priceMajor = subRow ? Number(subRow.plan_price ?? effectivePlan.price ?? 0) : 0;
      const amountCents = Math.round(priceMajor * 100);
      const currency = String(subRow?.plan_currency || effectivePlan.currency || 'USD').toUpperCase();
      const billingInterval = hasPaidRecord
        ? subRow.plan_billing_interval || 'monthly'
        : null;

      const canCancel = status === SUBSCRIPTION_STATUSES.ACTIVE || status === SUBSCRIPTION_STATUSES.PAST_DUE;
      const canResume = status === SUBSCRIPTION_STATUSES.CANCELLED && isPremium;
      const canManagePayment =
        Boolean(subRow?.provider_customer_id) &&
        (status === SUBSCRIPTION_STATUSES.ACTIVE ||
          status === SUBSCRIPTION_STATUSES.PAST_DUE ||
          status === SUBSCRIPTION_STATUSES.CANCELLED);

      return {
        id: subRow ? Number(subRow.id) : null,
        status,
        plan_code: isPremium ? subRow.plan_code : effectivePlan.code,
        plan_name: isPremium ? subRow.plan_name : effectivePlan.name,
        is_premium: isPremium,
        amount_cents: hasPaidRecord ? amountCents : 0,
        currency,
        billing_interval: billingInterval,
        start_date: subRow ? toIso(subRow.starts_at) : null,
        renewal_date: subRow ? toIso(subRow.ends_at) : null,
        cancelled_at: subRow ? toIso(subRow.cancelled_at) : null,
        auto_renew: status === SUBSCRIPTION_STATUSES.ACTIVE && !subRow?.cancel_at_period_end,
        entitlements: buildEntitlementsSummary(entitlements, isPremium),
        limits: buildLimitsMap(entitlements),
        can_cancel: canCancel,
        can_resume: canResume,
        can_manage_payment: canManagePayment,
      };
    },

    /**
     * GET /api/v1/subscriptions/usage & GET /api/v1/billing/usage
     */
    async getUsageAndQuotas(userId) {
      return usageService.getBillingUsageDetails(userId);
    },

    /**
     * POST /api/v1/subscriptions/cancel
     * Schedules cancellation at period end so the learner keeps paid access through `ends_at`.
     */
    async cancelSubscription(userId, payload = {}) {
      const now = nowProvider();
      const subRow = await repository.findCurrentSubscriptionForUser(userId);
      const { status, isPremium } = resolveEffectiveSubscriptionState(subRow, now);

      if (
        !subRow ||
        !isPremium ||
        (status !== SUBSCRIPTION_STATUSES.ACTIVE && status !== SUBSCRIPTION_STATUSES.PAST_DUE)
      ) {
        throw ApiError.conflict(
          'Only an active or past-due paid subscription can be cancelled.',
          ERROR_CODES.SUBSCRIPTION_STATE_CONFLICT,
          { current_status: status }
        );
      }

      if (subRow.provider_reference && typeof paymentProvider?.cancelSubscription === 'function') {
        if (typeof paymentProvider.isConfigured === 'function' && paymentProvider.isConfigured()) {
          await paymentProvider.cancelSubscription(subRow.provider_reference, {
            cancelAtPeriodEnd: true,
          });
        }
      }

      await repository.updateCancellationState(subRow.id, userId, {
        status: SUBSCRIPTION_STATUSES.CANCELLED,
        cancelAtPeriodEnd: true,
        cancelledAt: now,
        reason: payload.reason ?? null,
        feedback: payload.feedback ?? null,
      });

      return this.getCurrentSubscription(userId);
    },

    /**
     * POST /api/v1/subscriptions/resume
     * Resumes auto-renewal for a cancelled subscription that has not yet expired.
     */
    async resumeSubscription(userId) {
      const now = nowProvider();
      const subRow = await repository.findCurrentSubscriptionForUser(userId);
      const { status, isPremium } = resolveEffectiveSubscriptionState(subRow, now);

      if (!subRow || !isPremium || status !== SUBSCRIPTION_STATUSES.CANCELLED) {
        throw ApiError.conflict(
          'Only a cancelled subscription with remaining paid time can be resumed.',
          ERROR_CODES.SUBSCRIPTION_STATE_CONFLICT,
          { current_status: status }
        );
      }

      if (subRow.provider_reference && typeof paymentProvider?.resumeSubscription === 'function') {
        if (typeof paymentProvider.isConfigured === 'function' && paymentProvider.isConfigured()) {
          await paymentProvider.resumeSubscription(subRow.provider_reference);
        }
      }

      await repository.updateCancellationState(subRow.id, userId, {
        status: SUBSCRIPTION_STATUSES.ACTIVE,
        cancelAtPeriodEnd: false,
        cancelledAt: null,
        reason: null,
        feedback: null,
      });

      return this.getCurrentSubscription(userId);
    },

    /**
     * Centralized authoritative server-side entitlement & quota check (BR-09, FR-PLAN-TIER-01).
     * Never trusts client-supplied plan flags or quota counts.
     */
    async assertFeatureAccess(
      userId,
      featureKey,
      { quotaErrorCode = ERROR_CODES.QUOTA_EXCEEDED, connection = null } = {}
    ) {
      const { now, status, isPremium, effectivePlan, entitlements } =
        await loadEffectivePlanAndEntitlements(userId, connection);

      if (status === SUBSCRIPTION_STATUSES.SUSPENDED) {
        throw ApiError.forbidden(
          'Your subscription is currently suspended pending billing review. Core Free workspace remains available.',
          ERROR_CODES.PLAN_RESTRICTED,
          {
            feature_key: featureKey,
            plan_code: effectivePlan.code,
            subscription_status: status,
          }
        );
      }

      const ent = entitlements.find((e) => String(e.feature_key) === String(featureKey)) || null;
      if (!ent) {
        throw ApiError.serviceUnavailable(
          'Authoritative entitlement configuration for this feature is temporarily unavailable.',
          ERROR_CODES.SERVICE_UNAVAILABLE,
          { feature_key: featureKey }
        );
      }

      if (!ent.is_enabled) {
        throw ApiError.forbidden(
          `The '${featureKey}' feature requires an active Premium subscription.`,
          ERROR_CODES.PREMIUM_REQUIRED,
          {
            feature_key: featureKey,
            plan_code: effectivePlan.code,
            plan_name: effectivePlan.name,
            subscription_status: status,
            upgrade_required: true,
          }
        );
      }

      const isUnlimited = ent.quota_limit === null || ent.quota_limit === undefined;
      if (isUnlimited) {
        return {
          allowed: true,
          feature_key: featureKey,
          plan_code: effectivePlan.code,
          plan_name: effectivePlan.name,
          subscription_status: status,
          is_premium: isPremium,
          is_unlimited: true,
          quota_limit: null,
          used: null,
          remaining: null,
          reset_at: null,
        };
      }

      const limit = Number(ent.quota_limit);
      let used = 0;
      let resetAt = null;

      if (
        featureKey === FEATURE_KEYS.MAX_ACTIVE_SUBJECTS ||
        featureKey === FEATURE_KEYS.MAX_ACTIVE_TASKS
      ) {
        const counts = await repository.countActiveWorkspaceResources(userId, connection);
        used =
          featureKey === FEATURE_KEYS.MAX_ACTIVE_SUBJECTS
            ? counts.activeSubjects
            : counts.activeTasks;
      } else {
        const { periodStart, periodEnd } = resolveQuotaPeriodWindow(
          ent.quota_period || QUOTA_PERIODS.MONTHLY,
          now
        );
        used = await repository.countFeatureUsageInWindow(
          userId,
          featureKey,
          periodStart,
          periodEnd,
          connection
        );
        resetAt = periodEnd.toISOString();
      }

      if (used >= limit) {
        throw ApiError.forbidden(
          `You have reached your ${ent.quota_period} limit (${used}/${limit}) for '${featureKey}' on the ${effectivePlan.name} plan.`,
          quotaErrorCode,
          {
            feature_key: featureKey,
            plan_code: effectivePlan.code,
            plan_name: effectivePlan.name,
            subscription_status: status,
            quota_period: ent.quota_period,
            quota_limit: limit,
            used,
            remaining: 0,
            reset_at: resetAt,
          }
        );
      }

      return {
        allowed: true,
        feature_key: featureKey,
        plan_code: effectivePlan.code,
        plan_name: effectivePlan.name,
        subscription_status: status,
        is_premium: isPremium,
        is_unlimited: false,
        quota_limit: limit,
        used,
        remaining: Math.max(0, limit - used),
        reset_at: resetAt,
      };
    },
  };
}

export const subscriptionService = createSubscriptionService();

export default subscriptionService;
