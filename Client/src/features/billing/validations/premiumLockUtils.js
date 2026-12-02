import { WORKSPACE_ROUTES } from '../../../app/constants/routes.js';
import { formatQuotaResetLabel } from './usageQuotaUtils.js';

/**
 * Pure feature metadata, safe return-path validation, and authoritative backend
 * entitlement/quota restriction resolver for Screen 65 — Premium Feature Locked / Quota Exceeded.
 *
 * Security invariant: Frontend state never authorizes premium access; backend subscription
 * and usage quota responses are the authoritative source for feature eligibility.
 */

export const RESTRICTED_FEATURE_CATALOG = {
  multi_week_horizon: {
    key: 'multi_week_horizon',
    title: 'Extended Multi-Week Planning Horizon',
    sectionLabel: 'Study Planner',
    returnTo: WORKSPACE_ROUTES.PLANNER,
    returnLabel: 'Return to Study Planner',
    lockedDescription:
      'Multi-week AI planning horizons are included with the Premium plan and are not enabled on your current plan.',
    benefitTitle: 'What Premium unlocks here',
    benefitDescription:
      'Plan across multi-week exam windows, automatically rebalance priorities when deadlines shift, and access your full-term plan history.',
    exceededBenefitTitle: 'Need more planning capacity?',
    exceededBenefitDescription:
      'Upgrading to Premium expands your multi-week AI planning capacity so you can adjust schedules whenever exam dates change.',
    defaultContextNote:
      'Your current study planner draft is preserved and will remain intact when you return.',
    quotaKeys: ['multi_week_horizon', 'planning_horizon'],
  },
  ai_plan_generation: {
    key: 'ai_plan_generation',
    title: 'AI Study Plan Generation',
    exceededTitle: 'AI Plan Generation Quota Reached',
    sectionLabel: 'Study Planner',
    returnTo: WORKSPACE_ROUTES.PLANNER,
    returnLabel: 'Return to Study Planner',
    lockedDescription:
      'Automated AI study plan generation requires an eligible subscription tier with active planner entitlements.',
    benefitTitle: 'What Premium unlocks here',
    benefitDescription:
      'Generate adaptive study schedules more frequently, rebalance around exam milestones, and unlock extended planning horizons.',
    exceededBenefitTitle: 'Need more generations this period?',
    exceededBenefitDescription:
      'Upgrading to Premium expands your AI plan generation quota so you can regenerate schedules whenever exam dates or priorities change.',
    defaultContextNote:
      'Your planning draft is saved. You can also arrange study blocks manually on your timetable without losing your setup.',
    quotaKeys: ['ai_plan_generation', 'ai_plan_generations', 'plan_generations'],
  },
  ai_study_assistant: {
    key: 'ai_study_assistant',
    title: 'AI Study Assistant',
    exceededTitle: 'AI Study Assistant Quota Reached',
    sectionLabel: 'AI Study Assistant',
    returnTo: WORKSPACE_ROUTES.AI_ASSISTANT,
    returnLabel: 'Return to AI Assistant',
    lockedDescription:
      'Extended AI Study Assistant workflows are included with the Premium plan and are restricted on your current tier.',
    benefitTitle: 'What Premium unlocks here',
    benefitDescription:
      'Ask deeper follow-up questions about your workload, exam pacing, and subject trade-offs with higher assistant quotas.',
    exceededBenefitTitle: 'Need more assistant prompts?',
    exceededBenefitDescription:
      'Upgrading to Premium significantly expands your periodic AI Study Assistant prompt quota.',
    defaultContextNote:
      'Your conversation context is preserved. You can continue organizing tasks and exams manually at any time.',
    quotaKeys: ['ai_study_assistant', 'ai_assistant', 'assistant_prompts'],
  },
  advanced_analytics: {
    key: 'advanced_analytics',
    title: 'Advanced Progress Analytics',
    sectionLabel: 'Analytics',
    returnTo: WORKSPACE_ROUTES.ANALYTICS,
    returnLabel: 'Return to Analytics',
    lockedDescription:
      'Extended multi-term progress analytics and workload trend exports are included with the Premium plan.',
    benefitTitle: 'What Premium unlocks here',
    benefitDescription:
      'Inspect multi-week study consistency trends, subject pacing forecasts, and historical exam readiness breakdowns.',
    exceededBenefitTitle: 'Need expanded analytics history?',
    exceededBenefitDescription:
      'Upgrading to Premium unlocks full-term analytics views and expanded reporting quotas.',
    defaultContextNote:
      'Your recorded study sessions and analytics history remain safely stored in your workspace.',
    quotaKeys: ['advanced_analytics', 'analytics'],
  },
};

/**
 * Validates that a `returnTo` route is a safe internal relative application path
 * (prevents open-redirect vulnerabilities via untrusted query params).
 */
export function resolveSafeInternalReturnPath(rawPath, fallbackPath = WORKSPACE_ROUTES.PLANNER) {
  const value = String(rawPath ?? '').trim();
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('://')) {
    return fallbackPath;
  }
  return value;
}

export function resolveFeatureMetadata(featureKey, customFeatureName = '') {
  const normalizedKey = String(featureKey ?? '')
    .trim()
    .toLowerCase();
  const matched = RESTRICTED_FEATURE_CATALOG[normalizedKey];
  if (matched) return matched;

  const fallbackTitle = String(customFeatureName ?? '').trim() || 'Premium Workspace Feature';
  return {
    key: normalizedKey || 'premium_feature',
    title: fallbackTitle,
    exceededTitle: `${fallbackTitle} Quota Reached`,
    sectionLabel: 'Study Workspace',
    returnTo: WORKSPACE_ROUTES.PLANNER,
    returnLabel: 'Return to Study Planner',
    lockedDescription: `${fallbackTitle} is included with the Premium plan and is not available on your current plan.`,
    benefitTitle: 'What Premium unlocks here',
    benefitDescription:
      'Unlock higher AI generation quotas, extended multi-week planning horizons, and full academic analytics.',
    exceededBenefitTitle: 'Need higher usage limits?',
    exceededBenefitDescription:
      'Upgrading to Premium expands your periodic quota limits across AI planning and assistant tools.',
    defaultContextNote:
      'Your current workspace progress is preserved and will remain intact.',
    quotaKeys: normalizedKey ? [normalizedKey] : [],
  };
}

/**
 * Matches the backend quota category corresponding to the requested feature (if available).
 */
export function findMatchingQuotaCategory(usageDetails, featureMeta) {
  const categories = Array.isArray(usageDetails?.categories) ? usageDetails.categories : [];
  if (categories.length === 0) return null;

  const targetKeys = new Set(
    [featureMeta.key, ...(featureMeta.quotaKeys || [])].map((k) => String(k).toLowerCase())
  );

  return (
    categories.find((cat) => targetKeys.has(String(cat.key ?? '').toLowerCase())) ||
    categories.find((cat) =>
      Array.from(targetKeys).some((k) => String(cat.key ?? '').toLowerCase().includes(k))
    ) ||
    null
  );
}

/**
 * Reconciles the requested feature/restriction hint against authoritative backend subscription
 * and usage quota responses.
 *
 * Returns:
 * - `mode`: 'locked' | 'exceeded' | 'unlocked'
 * - `planName`, `isPremium`
 * - `quota`: { used, limit, remaining, unit, resetLabel, isUnlimited } | null
 * - `featureMeta`
 */
export function resolveFeatureRestrictionState({
  featureKey,
  customFeatureName = '',
  requestedMode = 'locked',
  subscription = null,
  usageDetails = null,
  fallbackQuotaHint = null,
} = {}) {
  const featureMeta = resolveFeatureMetadata(featureKey, customFeatureName);
  const matchedQuota = findMatchingQuotaCategory(usageDetails, featureMeta);

  const planName =
    usageDetails?.planName ||
    subscription?.planName ||
    subscription?.planDisplayName ||
    'Current Plan';

  const isPremium = Boolean(
    usageDetails?.isPremium ??
      subscription?.isPremium ??
      String(planName).toLowerCase().includes('premium')
  );

  // Check if backend explicitly confirms feature restriction or quota exhaustion
  const quotaExceededOnServer = Boolean(matchedQuota?.isExceeded);
  const quotaUnavailableOnServer = Boolean(matchedQuota?.isUnavailable);

  const quotaResetAt =
    matchedQuota?.resetAt ||
    usageDetails?.nextResetAt ||
    fallbackQuotaHint?.resetAt ||
    null;

  const resetLabel = quotaResetAt
    ? formatQuotaResetLabel(quotaResetAt, { isUnlimited: Boolean(matchedQuota?.isUnlimited) })
    : null;

  const quotaSummary = matchedQuota
    ? {
        used: matchedQuota.used,
        limit: matchedQuota.limit,
        remaining: matchedQuota.remaining,
        unit: matchedQuota.unit || 'requests',
        isUnlimited: matchedQuota.isUnlimited,
        resetLabel,
      }
    : fallbackQuotaHint &&
        (fallbackQuotaHint.used !== undefined ||
          fallbackQuotaHint.limit !== undefined ||
          resetLabel)
      ? {
          used: fallbackQuotaHint.used ?? null,
          limit: fallbackQuotaHint.limit ?? null,
          remaining: fallbackQuotaHint.remaining ?? null,
          unit: fallbackQuotaHint.unit || 'requests',
          isUnlimited: false,
          resetLabel,
        }
      : null;

  // Authoritative mode resolution:
  // 1. If server explicitly says the quota is exhausted -> 'exceeded'
  // 2. If server confirms Premium & matched quota is neither exceeded nor unavailable -> 'unlocked'
  // 3. If requestedMode === 'exceeded' (e.g. arrived from 429) -> 'exceeded'
  // 4. Otherwise -> 'locked'
  let mode = requestedMode === 'exceeded' ? 'exceeded' : 'locked';
  if (quotaExceededOnServer) {
    mode = 'exceeded';
  } else if (quotaUnavailableOnServer) {
    mode = 'locked';
  } else if (
    isPremium &&
    (usageDetails || subscription) &&
    requestedMode !== 'exceeded' &&
    (!matchedQuota || !matchedQuota.isExceeded)
  ) {
    mode = 'unlocked';
  } else if (
    isPremium &&
    matchedQuota &&
    (matchedQuota.isUnlimited || (matchedQuota.remaining !== null && matchedQuota.remaining > 0))
  ) {
    mode = 'unlocked';
  }

  return {
    mode,
    featureMeta,
    planName,
    isPremium,
    quota: quotaSummary,
    hasBackendVerification: Boolean(usageDetails || subscription),
  };
}
