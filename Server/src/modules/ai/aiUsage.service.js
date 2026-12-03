import { ERROR_CODES } from '../../constants/errorCodes.js';
import {
  FEATURE_KEYS,
  PLAN_CODES,
  QUOTA_PERIODS,
  SUBSCRIPTION_STATUSES,
} from '../../constants/subscriptionPlans.js';
import { ApiError } from '../../utils/ApiError.js';
import { aiRepository as defaultAIRepository } from './ai.repository.js';

const FEATURE_DISPLAY_META = Object.freeze({
  [FEATURE_KEYS.AI_PLAN_GENERATION]: {
    name: 'AI plan generation usage',
    label: 'AI Study Plan Generation',
    description: 'Automated study schedule generations and priority rebalancing',
    unit: 'generations',
  },
  [FEATURE_KEYS.AI_STUDY_ASSISTANT]: {
    name: 'AI Study Assistant prompts',
    label: 'AI Study Assistant',
    description: 'Interactive academic planning questions and study strategy guidance',
    unit: 'prompts',
  },
  [FEATURE_KEYS.MAX_ACTIVE_SUBJECTS]: {
    name: 'Active subjects',
    label: 'Active Subjects',
    description: 'Concurrent active courses tracked in your study workspace',
    unit: 'subjects',
  },
  [FEATURE_KEYS.MAX_ACTIVE_TASKS]: {
    name: 'Active tasks',
    label: 'Active Tasks',
    description: 'Open pending or in-progress tasks across your subjects',
    unit: 'tasks',
  },
  [FEATURE_KEYS.EXTENDED_PLAN_HISTORY]: {
    name: 'Plan history retention',
    label: 'Plan History Window',
    description: 'Days of study plan history accessible in your workspace',
    unit: 'days',
    isWindow: true,
  },
});

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

/**
 * Computes UTC `[periodStart, periodEnd]` boundaries for a given quota period.
 * @param {string} period
 * @param {Date} [now]
 */
export function resolveQuotaPeriodWindow(period = QUOTA_PERIODS.WEEKLY, now = new Date()) {
  const ref = now instanceof Date ? now : new Date(now);
  const year = ref.getUTCFullYear();
  const month = ref.getUTCMonth();
  const date = ref.getUTCDate();

  if (period === QUOTA_PERIODS.DAILY) {
    return {
      periodStart: new Date(Date.UTC(year, month, date, 0, 0, 0, 0)),
      periodEnd: new Date(Date.UTC(year, month, date, 23, 59, 59, 999)),
    };
  }

  if (period === QUOTA_PERIODS.MONTHLY) {
    return {
      periodStart: new Date(Date.UTC(year, month, 1, 0, 0, 0, 0)),
      periodEnd: new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999)),
    };
  }

  if (period === QUOTA_PERIODS.LIFETIME) {
    return {
      periodStart: new Date(Date.UTC(2000, 0, 1, 0, 0, 0, 0)),
      periodEnd: new Date(Date.UTC(2099, 11, 31, 23, 59, 59, 999)),
    };
  }

  // Weekly: Monday 00:00:00.000 UTC through Sunday 23:59:59.999 UTC
  const dayOfWeek = ref.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(Date.UTC(year, month, date + diffToMonday, 0, 0, 0, 0));
  const sunday = new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
  return {
    periodStart: monday,
    periodEnd: sunday,
  };
}

/**
 * Factory creating the authoritative server-side AI usage & quota service (FR-PLAN-TIER-01, BR-09).
 *
 * Integrity Guarantee:
 * - Derives entitlements strictly from server-side `subscriptions`, `subscription_plans`,
 *   `feature_entitlements`, and `usage_records`.
 * - NEVER invents quota counts or default numeric limits when authoritative data is unavailable.
 */
export function createAIUsageService({
  repository = defaultAIRepository,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    async getFeatureQuotaStatus(userId, featureKey, connection = null) {
      const now = nowProvider();
      const entitlement = await repository.findEntitlementForUser(
        userId,
        featureKey,
        connection,
        now
      );
      const display = FEATURE_DISPLAY_META[featureKey] || {
        name: featureKey,
        label: featureKey,
        description: '',
        unit: 'requests',
      };

      const isKnown = entitlement && entitlement.isKnown !== false && Boolean(entitlement.quotaPeriod);
      if (!isKnown) {
        return {
          feature_key: featureKey,
          feature_label: display.label,
          unit_label: display.unit,
          plan_code: entitlement?.planCode || null,
          plan_name: entitlement?.planName || null,
          subscription_status: entitlement?.subscriptionStatus || null,
          is_premium: Boolean(entitlement?.isPremium),
          is_known: false,
          is_unavailable: true,
          is_enabled: false,
          is_restricted: Boolean(entitlement?.isRestricted),
          is_unlimited: false,
          is_exhausted: false,
          quota_period: null,
          period: null,
          quota_limit: null,
          limit: null,
          used: null,
          remaining: null,
          period_start: null,
          period_end: null,
          reset_at: null,
        };
      }

      const { periodStart, periodEnd } = resolveQuotaPeriodWindow(entitlement.quotaPeriod, now);
      const used = await repository.countUsageForPeriod(
        userId,
        featureKey,
        periodStart,
        periodEnd,
        connection
      );

      if (used === null || used === undefined || !Number.isFinite(Number(used))) {
        return {
          feature_key: featureKey,
          feature_label: display.label,
          unit_label: display.unit,
          plan_code: entitlement.planCode,
          plan_name: entitlement.planName,
          subscription_status: entitlement.subscriptionStatus,
          is_premium: Boolean(
            entitlement.isPremium ??
              (entitlement.planCode === PLAN_CODES.PREMIUM_MONTHLY ||
                entitlement.planCode === PLAN_CODES.PREMIUM_ANNUAL)
          ),
          is_known: false,
          is_unavailable: true,
          is_enabled: Boolean(entitlement.isEnabled),
          is_restricted: Boolean(entitlement.isRestricted || !entitlement.isEnabled),
          is_unlimited: false,
          is_exhausted: false,
          quota_period: entitlement.quotaPeriod,
          period: entitlement.quotaPeriod,
          quota_limit: null,
          limit: null,
          used: null,
          remaining: null,
          period_start: periodStart.toISOString(),
          period_end: periodEnd.toISOString(),
          reset_at: periodEnd.toISOString(),
        };
      }

      const isEnabled = Boolean(entitlement.isEnabled);
      const isRestricted = Boolean(entitlement.isRestricted || !isEnabled);
      const isUnlimited =
        isEnabled && (entitlement.quotaLimit === null || entitlement.quotaLimit === undefined);
      const limit = isUnlimited ? null : Number(entitlement.quotaLimit);
      const numericUsed = Math.max(0, Number(used));
      const remaining = isUnlimited ? null : Math.max(0, limit - numericUsed);
      const isExhausted = !isUnlimited && limit !== null && numericUsed >= limit;
      const isPremium = Boolean(
        entitlement.isPremium ??
          (entitlement.planCode === PLAN_CODES.PREMIUM_MONTHLY ||
            entitlement.planCode === PLAN_CODES.PREMIUM_ANNUAL)
      );

      return {
        feature_key: featureKey,
        feature_label: display.label,
        unit_label: display.unit,
        plan_code: entitlement.planCode,
        plan_name: entitlement.planName,
        subscription_status: entitlement.subscriptionStatus,
        is_premium: isPremium,
        is_known: true,
        is_unavailable: false,
        is_enabled: isEnabled,
        is_restricted: isRestricted,
        is_unlimited: isUnlimited,
        is_exhausted: isExhausted,
        quota_period: entitlement.quotaPeriod,
        period: entitlement.quotaPeriod,
        quota_limit: limit,
        limit,
        used: numericUsed,
        remaining,
        period_start: periodStart.toISOString(),
        period_end: periodEnd.toISOString(),
        reset_at: isUnlimited ? null : periodEnd.toISOString(),
      };
    },

    /**
     * Authoritatively verifies that `userId` has an enabled entitlement and remaining quota.
     * - Unknown entitlement config -> HTTP 503 `SERVICE_UNAVAILABLE` (fails closed; never guesses!).
     * - Disabled / suspended entitlement -> HTTP 403 `PLAN_RESTRICTED` + `QUOTA_BLOCKED` telemetry.
     * - Exhausted quota -> HTTP 403 (`AI_QUOTA_EXCEEDED` / `PLAN_LIMIT_REACHED`) + `QUOTA_BLOCKED` telemetry.
     */
    async assertQuotaAvailable(
      userId,
      featureKey,
      { errorCode = ERROR_CODES.AI_QUOTA_EXCEEDED, connection = null, logBlockedTelemetry = true } = {}
    ) {
      const status = await this.getFeatureQuotaStatus(userId, featureKey, connection);

      if (!status.is_known || status.is_unavailable) {
        throw ApiError.serviceUnavailable(
          'Authoritative quota information for your account is temporarily unavailable. Please try again shortly.',
          ERROR_CODES.SERVICE_UNAVAILABLE,
          { feature_key: featureKey, reason: 'QUOTA_DATA_UNAVAILABLE' }
        );
      }

      if (!status.is_enabled || status.is_restricted) {
        if (logBlockedTelemetry) {
          await repository
            .logAIRequestMetadata(
              {
                userId,
                featureKey,
                provider: 'entitlement_guard',
                status: 'QUOTA_BLOCKED',
                errorCategory: ERROR_CODES.PLAN_RESTRICTED,
              },
              connection
            )
            .catch(() => {});
        }
        throw ApiError.forbidden(
          `Your current subscription status (${status.subscription_status || status.plan_name}) restricts access to this AI feature.`,
          ERROR_CODES.PLAN_RESTRICTED,
          {
            feature_key: featureKey,
            plan_code: status.plan_code,
            subscription_status: status.subscription_status,
          }
        );
      }

      if (!status.is_unlimited && status.used >= status.quota_limit) {
        if (logBlockedTelemetry) {
          await repository
            .logAIRequestMetadata(
              {
                userId,
                featureKey,
                provider: 'entitlement_guard',
                status: 'QUOTA_BLOCKED',
                errorCategory: errorCode,
              },
              connection
            )
            .catch(() => {});
        }
        throw ApiError.forbidden(
          `You have reached your ${status.quota_period} limit (${status.used}/${status.quota_limit}) for ${status.feature_label} on the ${status.plan_name} plan. Upgrade to Premium for expanded access or wait until the next reset window.`,
          errorCode,
          {
            feature_key: featureKey,
            plan_code: status.plan_code,
            quota_period: status.quota_period,
            quota_limit: status.quota_limit,
            used: status.used,
            remaining: 0,
            period_end: status.period_end,
            reset_at: status.reset_at,
          }
        );
      }

      return status;
    },

    /**
     * Records quota consumption in `usage_records` (inside an existing transaction when provided).
     */
    async consumeQuota(userId, featureKey, { quantity = 1, connection = null } = {}) {
      const now = nowProvider();
      const entitlement = await repository.findEntitlementForUser(
        userId,
        featureKey,
        connection,
        now
      );
      const { periodStart, periodEnd } = resolveQuotaPeriodWindow(
        entitlement?.quotaPeriod || QUOTA_PERIODS.MONTHLY,
        now
      );

      await repository.recordUsageEvent(
        {
          userId,
          featureKey,
          quantity,
          periodStart,
          periodEnd,
        },
        connection
      );

      return this.getFeatureQuotaStatus(userId, featureKey, connection);
    },

    async assertAndReserveQuota(userId, featureKey, options = {}) {
      const status = await this.assertQuotaAvailable(userId, featureKey, options);
      await this.consumeQuota(userId, featureKey, {
        quantity: 1,
        connection: options.connection ?? null,
      });
      return status;
    },

    /**
     * GET /api/v1/ai/usage
     * Returns both top-level quota fields (compatible with Screen 32 `useAIAssistant` &
     * Screen 33 `useAIUsageQuota`) and nested feature breakdowns (`ai_plan_generation`,
     * `ai_study_assistant`).
     */
    async getUserAIUsage(userId, { featureKey = FEATURE_KEYS.AI_STUDY_ASSISTANT } = {}) {
      const [planGeneration, studyAssistant] = await Promise.all([
        this.getFeatureQuotaStatus(userId, FEATURE_KEYS.AI_PLAN_GENERATION),
        this.getFeatureQuotaStatus(userId, FEATURE_KEYS.AI_STUDY_ASSISTANT),
      ]);

      const primary =
        featureKey === FEATURE_KEYS.AI_PLAN_GENERATION ? planGeneration : studyAssistant;

      if (!primary.is_known || primary.is_unavailable) {
        throw ApiError.serviceUnavailable(
          'Authoritative AI usage and quota details could not be verified from the server.',
          ERROR_CODES.SERVICE_UNAVAILABLE,
          { feature_key: primary.feature_key, reason: 'QUOTA_DATA_UNAVAILABLE' }
        );
      }

      return {
        // Flat top-level fields consumed directly by `normalizeUsageQuota` (Screen 32 & Screen 33)
        used: primary.used,
        limit: primary.limit,
        quota_limit: primary.quota_limit,
        remaining: primary.remaining,
        is_unlimited: primary.is_unlimited,
        is_exhausted: primary.is_exhausted,
        is_restricted: primary.is_restricted,
        period: primary.quota_period,
        quota_period: primary.quota_period,
        feature_key: primary.feature_key,
        feature_label: primary.feature_label,
        unit_label: primary.unit_label,
        reset_at: primary.reset_at,
        period_start: primary.period_start,
        period_end: primary.period_end,
        plan_code: primary.plan_code,
        plan_name: primary.plan_name,
        is_premium: primary.is_premium,
        subscription_status: primary.subscription_status,

        // Nested breakdown preserved for planner & cross-feature consumers
        features: {
          [FEATURE_KEYS.AI_PLAN_GENERATION]: planGeneration,
          [FEATURE_KEYS.AI_STUDY_ASSISTANT]: studyAssistant,
        },
        ai_plan_generation: planGeneration,
        ai_study_assistant: studyAssistant,
      };
    },

    /**
     * GET /api/v1/billing/usage and GET /api/v1/subscriptions/usage
     * Returns authoritative usage counts, limits, reset windows, and restrictions
     * directly compatible with `Client/src/features/billing/hooks/useUsageQuotaDetails.js`
     * (`normalizeUsageQuotaDetails`). Never invents missing counts or default quotas.
     */
    async getBillingUsageDetails(userId) {
      const now = nowProvider();
      const [allEnts, resourceCounts, aiPlanQuota, aiAssistantQuota] = await Promise.all([
        typeof repository.findAllEntitlementsForUser === 'function'
          ? repository.findAllEntitlementsForUser(userId, null, now)
          : Promise.resolve(null),
        typeof repository.countActiveWorkspaceResources === 'function'
          ? repository.countActiveWorkspaceResources(userId)
          : Promise.resolve({ activeSubjects: null, activeTasks: null }),
        this.getFeatureQuotaStatus(userId, FEATURE_KEYS.AI_PLAN_GENERATION),
        this.getFeatureQuotaStatus(userId, FEATURE_KEYS.AI_STUDY_ASSISTANT),
      ]);

      if (!aiPlanQuota.is_known && !aiAssistantQuota.is_known) {
        throw ApiError.serviceUnavailable(
          'Authoritative usage and quota details are currently unavailable.',
          ERROR_CODES.SERVICE_UNAVAILABLE,
          { reason: 'QUOTA_DATA_UNAVAILABLE' }
        );
      }

      const planCode = allEnts?.planCode || aiPlanQuota.plan_code || aiAssistantQuota.plan_code;
      const planName = allEnts?.planName || aiPlanQuota.plan_name || aiAssistantQuota.plan_name;
      const subscriptionStatus =
        allEnts?.subscriptionStatus ||
        aiPlanQuota.subscription_status ||
        aiAssistantQuota.subscription_status ||
        SUBSCRIPTION_STATUSES.FREE;
      const isPremium = Boolean(allEnts?.isPremium ?? aiPlanQuota.is_premium);
      const isSuspended = subscriptionStatus === SUBSCRIPTION_STATUSES.SUSPENDED;
      const renewalDate = toIsoTimestamp(allEnts?.renewalDate);

      const entByKey = new Map(
        (allEnts?.entitlements || []).map((e) => [String(e.feature_key), e])
      );

      const featureQuotas = [];

      // 1. AI Study Assistant prompts
      featureQuotas.push({
        key: FEATURE_KEYS.AI_STUDY_ASSISTANT,
        name: FEATURE_DISPLAY_META[FEATURE_KEYS.AI_STUDY_ASSISTANT].name,
        description: FEATURE_DISPLAY_META[FEATURE_KEYS.AI_STUDY_ASSISTANT].description,
        unit: FEATURE_DISPLAY_META[FEATURE_KEYS.AI_STUDY_ASSISTANT].unit,
        used: aiAssistantQuota.used,
        limit: aiAssistantQuota.limit,
        remaining: aiAssistantQuota.remaining,
        is_unlimited: aiAssistantQuota.is_unlimited,
        is_exceeded: aiAssistantQuota.is_exhausted,
        is_unavailable: aiAssistantQuota.is_unavailable,
        reset_at: aiAssistantQuota.reset_at,
      });

      // 2. Active Subjects (only when authoritative entitlement row exists)
      const subjEnt = entByKey.get(FEATURE_KEYS.MAX_ACTIVE_SUBJECTS);
      if (subjEnt) {
        const isUnlimited = !isSuspended && Boolean(subjEnt.is_enabled) && subjEnt.quota_limit === null;
        const limit = isUnlimited ? null : subjEnt.quota_limit !== null ? Number(subjEnt.quota_limit) : null;
        const used = resourceCounts?.activeSubjects ?? null;
        const isUnavailable = used === null || (!isUnlimited && limit === null);
        featureQuotas.push({
          key: FEATURE_KEYS.MAX_ACTIVE_SUBJECTS,
          name: FEATURE_DISPLAY_META[FEATURE_KEYS.MAX_ACTIVE_SUBJECTS].name,
          description: FEATURE_DISPLAY_META[FEATURE_KEYS.MAX_ACTIVE_SUBJECTS].description,
          unit: FEATURE_DISPLAY_META[FEATURE_KEYS.MAX_ACTIVE_SUBJECTS].unit,
          used,
          limit,
          remaining: !isUnlimited && !isUnavailable ? Math.max(0, limit - used) : null,
          is_unlimited: isUnlimited,
          is_exceeded: !isUnlimited && !isUnavailable && limit > 0 ? used >= limit : false,
          is_unavailable: isUnavailable,
          reset_at: null,
        });
      }

      // 3. Active Tasks (only when authoritative entitlement row exists)
      const taskEnt = entByKey.get(FEATURE_KEYS.MAX_ACTIVE_TASKS);
      if (taskEnt) {
        const isUnlimited = !isSuspended && Boolean(taskEnt.is_enabled) && taskEnt.quota_limit === null;
        const limit = isUnlimited ? null : taskEnt.quota_limit !== null ? Number(taskEnt.quota_limit) : null;
        const used = resourceCounts?.activeTasks ?? null;
        const isUnavailable = used === null || (!isUnlimited && limit === null);
        featureQuotas.push({
          key: FEATURE_KEYS.MAX_ACTIVE_TASKS,
          name: FEATURE_DISPLAY_META[FEATURE_KEYS.MAX_ACTIVE_TASKS].name,
          description: FEATURE_DISPLAY_META[FEATURE_KEYS.MAX_ACTIVE_TASKS].description,
          unit: FEATURE_DISPLAY_META[FEATURE_KEYS.MAX_ACTIVE_TASKS].unit,
          used,
          limit,
          remaining: !isUnlimited && !isUnavailable ? Math.max(0, limit - used) : null,
          is_unlimited: isUnlimited,
          is_exceeded: !isUnlimited && !isUnavailable && limit > 0 ? used >= limit : false,
          is_unavailable: isUnavailable,
          reset_at: null,
        });
      }

      // 4. Plan History Retention Window (if present in DB)
      const histEnt = entByKey.get(FEATURE_KEYS.EXTENDED_PLAN_HISTORY);
      if (histEnt) {
        const isUnlimited = !isSuspended && Boolean(histEnt.is_enabled) && histEnt.quota_limit === null;
        const limit = isUnlimited ? null : histEnt.quota_limit !== null ? Number(histEnt.quota_limit) : null;
        featureQuotas.push({
          key: FEATURE_KEYS.EXTENDED_PLAN_HISTORY,
          name: FEATURE_DISPLAY_META[FEATURE_KEYS.EXTENDED_PLAN_HISTORY].name,
          description: FEATURE_DISPLAY_META[FEATURE_KEYS.EXTENDED_PLAN_HISTORY].description,
          unit: FEATURE_DISPLAY_META[FEATURE_KEYS.EXTENDED_PLAN_HISTORY].unit,
          is_window: true,
          used: null,
          limit,
          remaining: null,
          is_unlimited: isUnlimited,
          is_exceeded: false,
          is_unavailable: !isUnlimited && limit === null,
          reset_at: null,
        });
      }

      const restrictions = [];
      if (isSuspended) {
        restrictions.push('AI features are temporarily restricted while subscription billing review is active.');
      }
      if (aiPlanQuota.is_exhausted) {
        restrictions.push('Weekly AI study plan generation quota has been reached.');
      }
      if (aiAssistantQuota.is_exhausted) {
        restrictions.push('Monthly AI Study Assistant prompt quota has been reached.');
      }

      const aiQuota = {
        key: FEATURE_KEYS.AI_PLAN_GENERATION,
        name: FEATURE_DISPLAY_META[FEATURE_KEYS.AI_PLAN_GENERATION].name,
        description: FEATURE_DISPLAY_META[FEATURE_KEYS.AI_PLAN_GENERATION].description,
        unit: FEATURE_DISPLAY_META[FEATURE_KEYS.AI_PLAN_GENERATION].unit,
        used: aiPlanQuota.used,
        limit: aiPlanQuota.limit,
        remaining: aiPlanQuota.remaining,
        is_unlimited: aiPlanQuota.is_unlimited,
        is_exceeded: aiPlanQuota.is_exhausted,
        is_unavailable: aiPlanQuota.is_unavailable,
        reset_at: aiPlanQuota.reset_at,
      };

      return {
        tier_name: planName || (isPremium ? 'Premium' : 'Free'),
        plan_code: planCode,
        plan_name: planName,
        subscription_status: subscriptionStatus,
        is_premium: isPremium,
        period_start: aiAssistantQuota.period_start || aiPlanQuota.period_start,
        period_end: aiAssistantQuota.period_end || aiPlanQuota.period_end,
        reset_at: aiPlanQuota.reset_at || aiAssistantQuota.reset_at,
        renewal_date: renewalDate,
        ai_quota: aiQuota,
        feature_quotas: featureQuotas,
        restrictions,
      };
    },
  };
}

export const aiUsageService = createAIUsageService();

export default aiUsageService;
