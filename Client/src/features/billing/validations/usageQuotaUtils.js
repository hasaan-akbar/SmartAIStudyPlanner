import { formatResetDateTime } from '../../ai-assistant/validations/assistantUtils.js';
import { formatBillingDate } from './subscriptionUtils.js';

/**
 * Pure Usage & Quota Details normalization and presentation helpers (Screen 48).
 * Backend responses are the single authoritative source for usage, remaining counts,
 * maximum limits, reset schedules, and subscription restrictions.
 */

function toSafeNonNegativeNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, parsed);
}

export function formatUsagePeriodRange(startIso, endIso, fallbackLabel = '') {
  const trimmedFallback = String(fallbackLabel ?? '').trim();
  if (!startIso && !endIso) {
    return trimmedFallback || 'Current billing period';
  }
  const startDate = startIso ? new Date(startIso) : null;
  const endDate = endIso ? new Date(endIso) : null;

  const validStart = startDate && !Number.isNaN(startDate.getTime());
  const validEnd = endDate && !Number.isNaN(endDate.getTime());

  if (validStart && validEnd) {
    const startFmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    }).format(startDate);
    const endFmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(endDate);
    return `${startFmt} – ${endFmt}`;
  }

  if (validStart) return `Since ${formatBillingDate(startIso)}`;
  if (validEnd) return `Through ${formatBillingDate(endIso)}`;
  return trimmedFallback || 'Current billing period';
}

export function formatQuotaResetLabel(resetAt, { isUnlimited = false } = {}) {
  if (isUnlimited && !resetAt) {
    return 'Not applicable (unlimited tier)';
  }
  if (!resetAt) {
    return 'Not scheduled';
  }
  const parsed = formatResetDateTime(resetAt);
  if (!parsed) {
    return String(resetAt).trim() || 'Not scheduled';
  }
  return `${parsed.dateLabel} at ${parsed.timeUtcLabel}`;
}

export function normalizeQuotaCategory(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const key = String(raw.key ?? raw.feature_key ?? raw.featureKey ?? raw.code ?? `quota-${index}`).trim();
  const name = String(raw.name ?? raw.label ?? raw.title ?? '').trim();
  if (!name) return null;

  const description = String(raw.description ?? raw.desc ?? '').trim();
  const unit = String(raw.unit ?? raw.unit_label ?? raw.unitLabel ?? 'items').trim();
  const isWindow = Boolean(raw.is_window ?? raw.isWindow ?? raw.quota_type === 'window');

  const rawLimit = raw.limit ?? raw.max ?? raw.maximum ?? raw.quota_limit ?? raw.quotaLimit;
  const isUnlimited = Boolean(
    raw.unlimited ??
      raw.is_unlimited ??
      raw.isUnlimited ??
      (rawLimit === null && raw.available !== false)
  );

  const used = toSafeNonNegativeNumber(raw.used ?? raw.current_usage ?? raw.currentUsage);
  const limit = isUnlimited ? null : toSafeNonNegativeNumber(rawLimit);
  const explicitRemaining = toSafeNonNegativeNumber(
    raw.remaining ?? raw.available_count ?? raw.availableCount
  );

  const isUnavailable =
    raw.unavailable === true ||
    raw.is_unavailable === true ||
    (!isUnlimited && limit === null && used === null);

  const remaining = isUnlimited
    ? null
    : explicitRemaining !== null
      ? explicitRemaining
      : limit !== null && used !== null
        ? Math.max(0, limit - used)
        : null;

  const isExceeded =
    !isUnlimited &&
    !isWindow &&
    !isUnavailable &&
    (typeof raw.is_exceeded === 'boolean'
      ? raw.is_exceeded
      : typeof raw.isExceeded === 'boolean'
        ? raw.isExceeded
        : limit !== null && used !== null && limit > 0
          ? used >= limit
          : false);

  const percent =
    isUnlimited
      ? 100
      : !isUnavailable && limit !== null && limit > 0 && used !== null
        ? Math.min(100, Math.round((used / limit) * 100))
        : 0;

  const resetAt = raw.reset_at ?? raw.resetAt ?? raw.next_reset_at ?? raw.nextResetAt ?? null;

  return {
    key,
    name,
    description,
    unit,
    isWindow,
    isUnlimited,
    isUnavailable,
    used,
    limit,
    remaining,
    isExceeded,
    percent,
    resetAt,
    resetLabel: resetAt ? formatQuotaResetLabel(resetAt, { isUnlimited }) : null,
  };
}

function normalizeSubscriptionStatus(rawStatus, isPremium) {
  const normalized = String(rawStatus ?? (isPremium ? 'ACTIVE' : 'FREE'))
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (normalized === 'CANCELED') return 'CANCELLED';
  return normalized || (isPremium ? 'ACTIVE' : 'FREE');
}

/**
 * Resolves honest subscription restriction notices when account status affects entitlements.
 */
export function getSubscriptionRestrictionNotice(subscriptionStatus, renewalDate = null) {
  const status = String(subscriptionStatus ?? 'FREE')
    .trim()
    .toUpperCase();
  const formattedDate = renewalDate ? formatBillingDate(renewalDate, '') : '';

  switch (status) {
    case 'PENDING':
      return {
        severity: 'warning',
        title: 'Payment verification pending — standard Free quotas currently apply',
        description:
          'Your workspace remains on Free tier usage limits until our payment provider confirms your subscription checkout.',
        ctaType: 'overview',
      };
    case 'PAST_DUE':
      return {
        severity: 'warning',
        title: 'Renewal payment past due — action required to keep expanded limits',
        description:
          'Your latest subscription renewal could not be collected. Update your payment method to avoid reverting to Free tier limits.',
        ctaType: 'manage',
      };
    case 'CANCELLED':
      return {
        severity: 'info',
        title: formattedDate
          ? `Cancellation scheduled — expanded quotas end on ${formattedDate}`
          : 'Cancellation scheduled — expanded quotas end after current paid period',
        description:
          'Auto-renewal is turned off. Your account will return to standard Free limits after your paid-through date with all study data preserved.',
        ctaType: 'manage',
      };
    case 'EXPIRED':
      return {
        severity: 'info',
        title: 'Previous Premium period expired — Free tier limits are active',
        description:
          'Your study subjects, tasks, and historical records are preserved, while new creations and AI generations follow Free tier limits.',
        ctaType: 'upgrade',
      };
    case 'SUSPENDED':
      return {
        severity: 'error',
        title: 'Premium entitlements paused under billing review',
        description:
          'Expanded Premium quotas are restricted while your account billing review is open. Core Free workspace access remains available.',
        ctaType: 'support',
      };
    default:
      return null;
  }
}

/**
 * Normalizes GET /api/v1/billing/usage payloads into authoritative Screen 48 view models.
 */
export function normalizeUsageQuotaDetails(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const rawAi =
    root.ai_quota ??
    root.aiQuota ??
    root.ai_generation ??
    root.aiGeneration ??
    root.primary_quota ??
    root.primaryQuota ??
    null;

  const rawFeatures =
    (Array.isArray(root.feature_quotas) && root.feature_quotas) ||
    (Array.isArray(root.featureQuotas) && root.featureQuotas) ||
    (Array.isArray(root.features) && root.features) ||
    (Array.isArray(root.quotas) && root.quotas) ||
    (Array.isArray(root.categories) && root.categories) ||
    [];

  // Also support flat AI usage response if server hasn't wrapped ai_quota yet
  const aiQuotaSource =
    rawAi && typeof rawAi === 'object'
      ? {
          key: 'ai_plan_generation',
          name: 'AI plan generation usage',
          description: 'Automated study schedule generations and priority rebalancing',
          unit: 'generations',
          ...rawAi,
        }
      : root.used !== undefined || root.limit !== undefined || root.is_unlimited !== undefined
        ? {
            key: 'ai_plan_generation',
            name: 'AI plan generation usage',
            description: 'Automated study schedule generations and priority rebalancing',
            unit: root.unit_label ?? root.unitLabel ?? 'generations',
            used: root.used,
            limit: root.limit,
            remaining: root.remaining,
            unlimited: root.unlimited ?? root.is_unlimited ?? root.isUnlimited,
            reset_at: root.reset_at ?? root.resetAt,
          }
        : null;

  const aiQuota = aiQuotaSource ? normalizeQuotaCategory(aiQuotaSource, 0) : null;
  const featureQuotas = rawFeatures
    .map((item, idx) => normalizeQuotaCategory(item, idx + 1))
    .filter((item) => item && item.key !== 'ai_plan_generation');

  if (!aiQuota && featureQuotas.length === 0) {
    return null;
  }

  const isPremium = Boolean(
    root.is_premium ??
      root.isPremium ??
      (root.plan_code ?? root.planCode ?? '').toString().toLowerCase().includes('premium')
  );
  const subscriptionStatus = normalizeSubscriptionStatus(
    root.subscription_status ?? root.subscriptionStatus ?? root.status,
    isPremium
  );

  const tierName =
    String(root.tier_name ?? root.tierName ?? root.plan_name ?? root.planName ?? '').trim() ||
    (isPremium ? 'Premium — Expanded AI & Analytics' : 'Free — Core Academic Workspace');

  const periodStart = root.period_start ?? root.periodStart ?? root.usage_period_start ?? null;
  const periodEnd = root.period_end ?? root.periodEnd ?? root.usage_period_end ?? null;
  const usagePeriodLabel = formatUsagePeriodRange(
    periodStart,
    periodEnd,
    root.usage_period ?? root.usagePeriod ?? ''
  );

  const resetAt =
    root.reset_at ??
    root.resetAt ??
    root.quota_reset_at ??
    root.quotaResetAt ??
    aiQuota?.resetAt ??
    null;

  const resetDateLabel = formatQuotaResetLabel(resetAt, {
    isUnlimited: Boolean(aiQuota?.isUnlimited),
  });

  const renewalDate =
    root.renewal_date ?? root.renewalDate ?? root.current_period_end ?? root.currentPeriodEnd ?? null;

  const serverRestrictions = Array.isArray(root.restrictions)
    ? root.restrictions.map((r) => String(r ?? '').trim()).filter(Boolean)
    : [];

  const restrictionNotice = getSubscriptionRestrictionNotice(subscriptionStatus, renewalDate);

  const anyQuotaExceeded = Boolean(
    aiQuota?.isExceeded || featureQuotas.some((feature) => feature.isExceeded)
  );

  const showUpgradeCta = !isPremium || subscriptionStatus === 'EXPIRED' || subscriptionStatus === 'FREE';

  let tierBadgeLabel = 'Standard Quotas';
  let tierBadgeClass = 'bg-surface-subtle text-primary-navy';
  if (subscriptionStatus === 'SUSPENDED') {
    tierBadgeLabel = 'Restricted';
    tierBadgeClass = 'bg-soft-red text-on-soft-red';
  } else if (aiQuota?.isExceeded || anyQuotaExceeded) {
    tierBadgeLabel = 'Quota Reached';
    tierBadgeClass = 'bg-soft-red text-on-soft-red';
  } else if (subscriptionStatus === 'PAST_DUE') {
    tierBadgeLabel = 'Past Due';
    tierBadgeClass = 'bg-soft-amber text-on-soft-amber';
  } else if (isPremium && subscriptionStatus === 'ACTIVE') {
    tierBadgeLabel = 'Active Premium';
    tierBadgeClass = 'bg-soft-green text-on-soft-green';
  } else if (isPremium && subscriptionStatus === 'CANCELLED') {
    tierBadgeLabel = 'Ending Soon';
    tierBadgeClass = 'bg-surface-subtle text-primary-navy';
  }

  return {
    tierName,
    subscriptionStatus,
    isPremium,
    showUpgradeCta,
    tierBadgeLabel,
    tierBadgeClass,
    usagePeriodLabel,
    resetAt,
    resetDateLabel,
    aiQuota,
    featureQuotas,
    anyQuotaExceeded,
    restrictionNotice,
    serverRestrictions,
  };
}
