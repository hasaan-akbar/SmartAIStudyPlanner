import { formatBillingDate } from '../../billing/validations/subscriptionUtils.js';
import {
  normalizeAdminAccountStatus,
  normalizeAdminSubscriptionLabel,
} from './adminUsersUtils.js';

/**
 * Pure Admin User Detail normalization, least-privilege field whitelisting,
 * audit-reason validation, and status presentation utilities (Screen 57).
 *
 * Security: Strictly withholds passwords, password hashes, MFA secrets, session/auth tokens,
 * payment secrets, and private student coursework/notes.
 */

export const ADMIN_ACTION_REASON_CATEGORIES = [
  'Policy violation / abuse',
  'Automated quota abuse',
  'User-requested hold',
  'Appeal approved / verified',
];

export const MAX_DETAIL_REASON_NOTE = 500;
export const MIN_DETAIL_REASON_NOTE = 5;
export const MAX_SUPPORT_REFERENCE = 64;

const VALID_USER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,127}$/;

export function isValidAdminUserId(value) {
  if (typeof value !== 'string') return false;
  return VALID_USER_ID_PATTERN.test(value.trim());
}

export function getUserInitials(name, email) {
  const source = String(name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatAuditDateTimeUtc(isoStr) {
  if (!isoStr) return '—';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return String(isoStr);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}`;
}

function formatQuotaCountPair(used, limit, unitSuffix = 'this period') {
  const hasUsed = used !== null && used !== undefined && Number.isFinite(Number(used));
  const hasLimit = limit !== null && limit !== undefined && Number.isFinite(Number(limit));
  if (!hasUsed && !hasLimit) return 'Unavailable';
  if (hasUsed && !hasLimit) return `${Math.max(0, Math.round(Number(used)))} ${unitSuffix} (Unlimited)`;
  if (!hasUsed && hasLimit) return `Limit ${Math.max(0, Math.round(Number(limit)))}`;
  return `${Math.max(0, Math.round(Number(used)))} / ${Math.max(0, Math.round(Number(limit)))} ${unitSuffix}`;
}

function formatSingleAggregateCount(value, suffix) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 'Unavailable';
  }
  return `${Math.max(0, Math.round(Number(value)))} ${suffix}`;
}

export function getAuditActionBadgePresentation(rawAction) {
  const normalized = String(rawAction ?? '')
    .trim()
    .toLowerCase();

  if (normalized.includes('suspend') || normalized.includes('revoke') || normalized.includes('ban')) {
    return {
      label: rawAction ? String(rawAction).trim() : 'Suspended',
      badgeClass: 'bg-soft-red text-on-soft-red',
    };
  }
  if (
    normalized.includes('reactivat') ||
    normalized.includes('verif') ||
    normalized.includes('restor')
  ) {
    return {
      label: rawAction ? String(rawAction).trim() : 'Verified',
      badgeClass: 'bg-soft-green text-on-soft-green',
    };
  }
  if (normalized.includes('warning') || normalized.includes('hold') || normalized.includes('pending')) {
    return {
      label: rawAction ? String(rawAction).trim() : 'Hold',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
    };
  }
  return {
    label: rawAction ? String(rawAction).trim() : 'Audit Event',
    badgeClass: 'bg-surface-subtle text-primary-navy',
  };
}

/**
 * Strictly whitelists least-privilege administrative user details from GET /api/v1/admin/users/:id.
 * Passwords, hashes, MFA secrets, tokens, payment credentials, and private academic notes are dropped.
 */
export function normalizeAdminUserDetail(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const userNode =
    root.user && typeof root.user === 'object' && !Array.isArray(root.user) ? root.user : root;

  const id = String(userNode.id ?? userNode.user_id ?? userNode.userId ?? '').trim();
  const email = String(userNode.email ?? '').trim();
  if (!id && !email) return null;

  const name =
    String(
      userNode.full_name ??
        userNode.fullName ??
        userNode.name ??
        [userNode.first_name ?? userNode.firstName, userNode.last_name ?? userNode.lastName]
          .filter(Boolean)
          .join(' ')
    ).trim() || 'Unnamed User';

  const accountStatus = normalizeAdminAccountStatus(
    userNode.account_status ?? userNode.accountStatus ?? userNode.status
  );

  const subRaw =
    (root.subscription && typeof root.subscription === 'object' ? root.subscription : null) ||
    (userNode.subscription && typeof userNode.subscription === 'object'
      ? userNode.subscription
      : {});

  const subscriptionState = normalizeAdminSubscriptionLabel(
    subRaw.status ??
      subRaw.tier ??
      userNode.subscription_status ??
      userNode.subscriptionStatus ??
      userNode.plan_tier ??
      userNode.planTier
  );

  const billingStatusCode = String(
    subRaw.billing_status ?? subRaw.billingStatus ?? subRaw.status ?? subscriptionState
  )
    .trim()
    .toUpperCase();

  const planLabel =
    String(subRaw.plan_name ?? subRaw.planName ?? subRaw.tier_label ?? '').trim() ||
    (subscriptionState === 'PREMIUM' ? 'Premium Tier' : 'Free Tier');

  const regRaw =
    (root.registration && typeof root.registration === 'object' ? root.registration : null) ||
    userNode;

  const mfaEnabled = Boolean(
    regRaw.mfa_enabled ?? regRaw.mfaEnabled ?? userNode.mfa_enabled ?? userNode.mfaEnabled
  );
  const rawAuthMethod = String(
    regRaw.auth_method ?? regRaw.authMethod ?? userNode.auth_method ?? userNode.authMethod ?? ''
  ).trim();
  const authMethodLabel =
    rawAuthMethod || (mfaEnabled ? 'Password (MFA On)' : 'Password (MFA Off)');

  const onboardingCompleted =
    typeof regRaw.onboarding_completed === 'boolean'
      ? regRaw.onboarding_completed
      : typeof regRaw.onboardingCompleted === 'boolean'
        ? regRaw.onboardingCompleted
        : null;
  const onboardingLabel =
    String(regRaw.onboarding_status ?? regRaw.onboardingStatus ?? '').trim() ||
    (onboardingCompleted === true
      ? 'Completed'
      : onboardingCompleted === false
        ? 'In progress'
        : 'Not recorded');

  const academicRaw =
    (root.academic && typeof root.academic === 'object' ? root.academic : null) ||
    (userNode.academic && typeof userNode.academic === 'object' ? userNode.academic : {});
  const academicProgram = String(
    academicRaw.program ??
      academicRaw.degree_program ??
      academicRaw.degreeProgram ??
      userNode.degree_program ??
      userNode.degreeProgram ??
      ''
  ).trim();

  const usageRaw =
    (root.usage_summary && typeof root.usage_summary === 'object' ? root.usage_summary : null) ||
    (root.usageSummary && typeof root.usageSummary === 'object' ? root.usageSummary : null) ||
    (root.usage && typeof root.usage === 'object' ? root.usage : {});

  const rawHistory =
    (Array.isArray(root.audit_history) && root.audit_history) ||
    (Array.isArray(root.auditHistory) && root.auditHistory) ||
    (Array.isArray(root.action_history) && root.action_history) ||
    (Array.isArray(root.actionHistory) && root.actionHistory) ||
    [];

  const auditHistory = rawHistory
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: String(item.id ?? `audit-${idx}`),
      timestampUtc: formatAuditDateTimeUtc(
        item.created_at ?? item.createdAt ?? item.timestamp ?? item.occurred_at
      ),
      administrator: String(
        item.administrator ?? item.admin_name ?? item.adminName ?? item.actor ?? 'System'
      ).trim(),
      action: String(item.action ?? item.event ?? 'Updated').trim(),
      reason: String(item.reason ?? item.recorded_reason ?? item.recordedReason ?? '—').trim(),
    }));

  const rawProvider = String(
    subRaw.payment_provider ?? subRaw.paymentProvider ?? subRaw.provider ?? ''
  ).trim();

  return {
    id: id || email,
    name,
    initials: getUserInitials(name, email),
    email: email || '—',
    emailVerified: Boolean(
      userNode.email_verified ?? userNode.emailVerified ?? regRaw.email_verified ?? false
    ),
    role: String(userNode.role ?? 'STUDENT')
      .trim()
      .toUpperCase(),
    accountStatus,
    subscriptionState,
    planLabel,
    registration: {
      registeredLabel: formatBillingDate(
        regRaw.registered_at ??
          regRaw.registeredAt ??
          regRaw.created_at ??
          regRaw.createdAt ??
          userNode.created_at,
        '—'
      ),
      onboardingLabel,
      authMethodLabel,
      lastSignInLabel: formatBillingDate(
        regRaw.last_sign_in_at ??
          regRaw.lastSignInAt ??
          userNode.last_sign_in_at ??
          userNode.lastSignInAt,
        'Never recorded'
      ),
      academicProgram: academicProgram || null,
    },
    subscription: {
      planLabel,
      billingStatusCode,
      renewalDateLabel: formatBillingDate(
        subRaw.renewal_date ??
          subRaw.renewalDate ??
          subRaw.current_period_end ??
          subRaw.currentPeriodEnd,
        'Not applicable'
      ),
      paymentProviderLabel: rawProvider || 'None linked',
    },
    usage: {
      aiPlanGenerationsLabel: formatQuotaCountPair(
        usageRaw.ai_plan_generations_used ?? usageRaw.aiPlanGenerationsUsed,
        usageRaw.ai_plan_generations_limit ?? usageRaw.aiPlanGenerationsLimit
      ),
      aiAssistantPromptsLabel: formatQuotaCountPair(
        usageRaw.ai_assistant_prompts_used ?? usageRaw.aiAssistantPromptsUsed,
        usageRaw.ai_assistant_prompts_limit ?? usageRaw.aiAssistantPromptsLimit
      ),
      subjectsCountLabel: formatSingleAggregateCount(
        usageRaw.subjects_count ?? usageRaw.subjectsCount,
        'configured'
      ),
      focusSessionsLabel: formatSingleAggregateCount(
        usageRaw.focus_sessions_completed ?? usageRaw.focusSessionsCompleted,
        'completed'
      ),
    },
    auditHistory,
  };
}

/**
 * Validates the sensitive action reason capture form on Screen 57.
 */
export function validateSensitiveActionForm({ category = '', reference = '', note = '' } = {}) {
  const normalizedCategory = String(category ?? '').trim();
  const normalizedRef = String(reference ?? '').trim();
  const normalizedNote = String(note ?? '').trim();

  const errors = {};

  if (!normalizedCategory || !ADMIN_ACTION_REASON_CATEGORIES.includes(normalizedCategory)) {
    errors.category = 'Please select a supported reason category.';
  }

  if (normalizedRef.length > MAX_SUPPORT_REFERENCE) {
    errors.reference = `Reference must be ${MAX_SUPPORT_REFERENCE} characters or fewer.`;
  }

  if (normalizedNote.length < MIN_DETAIL_REASON_NOTE) {
    errors.note = `Please enter a clear administrative reason (at least ${MIN_DETAIL_REASON_NOTE} characters) before confirming.`;
  } else if (normalizedNote.length > MAX_DETAIL_REASON_NOTE) {
    errors.note = `Administrative reason note must be ${MAX_DETAIL_REASON_NOTE} characters or fewer.`;
  }

  const formattedReason = `${normalizedCategory}${normalizedRef ? ` (${normalizedRef})` : ''}: ${normalizedNote}`;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      category: normalizedCategory,
      reference: normalizedRef,
      note: normalizedNote,
      formattedReason,
    },
  };
}
