/**
 * Pure normalization, diffing, and validation utilities for Screen 59 —
 * Admin Feature & Quota Configuration (`/admin/features-quotas`).
 *
 * Security principle: Frontend validation prevents accidental misconfiguration before
 * submission, while authoritative quota enforcement always remains on the backend.
 */

export const SUPPORTED_ENTITLEMENT_STATUSES = ['Enabled', 'Disabled'];
export const SUPPORTED_QUOTA_PERIODS = ['Daily', 'Weekly', 'Monthly', 'Unlimited', 'None'];

const MAX_QUOTA_LIMIT = 1_000_000;
const MIN_AUDIT_NOTE_LENGTH = 5;
const MAX_AUDIT_NOTE_LENGTH = 300;
const POSITIVE_INT_REGEX = /^\d+$/;

function formatAuditTimestampUtc(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}`;
}

function formatShortUpdatedLabel(isoStr, updatedBy) {
  if (!isoStr && !updatedBy) return '—';
  let dateLabel = '';
  if (isoStr) {
    const d = new Date(isoStr);
    dateLabel = Number.isNaN(d.getTime())
      ? String(isoStr)
      : new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: '2-digit',
          timeZone: 'UTC',
        }).format(d);
  }
  const actor = String(updatedBy ?? '').trim();
  if (dateLabel && actor) return `${dateLabel} · ${actor}`;
  return dateLabel || actor || '—';
}

export function normalizeEntitlementStatus(rawStatus, isEnabledFlag) {
  if (typeof isEnabledFlag === 'boolean') {
    return isEnabledFlag ? 'Enabled' : 'Disabled';
  }
  const val = String(rawStatus ?? 'Enabled')
    .trim()
    .toLowerCase();
  if (['disabled', 'false', 'inactive', 'off', '0'].includes(val)) {
    return 'Disabled';
  }
  return 'Enabled';
}

export function normalizeQuotaPeriod(rawPeriod) {
  const val = String(rawPeriod ?? '')
    .trim()
    .toLowerCase();
  if (val === 'day' || val === 'daily') return 'Daily';
  if (val === 'week' || val === 'weekly') return 'Weekly';
  if (val === 'month' || val === 'monthly') return 'Monthly';
  if (val === 'unlimited' || val === 'inf' || val === 'infinite') return 'Unlimited';
  if (val === 'none' || val === '') return 'None';
  return 'None';
}

export function normalizeQuotaLimitDisplay(rawLimit, period, status) {
  if (status === 'Disabled') return '0';
  if (
    rawLimit === null ||
    rawLimit === -1 ||
    String(rawLimit ?? '')
      .trim()
      .toLowerCase() === 'unlimited' ||
    period === 'Unlimited'
  ) {
    return 'Unlimited';
  }
  if (rawLimit === undefined || rawLimit === '') {
    return '0';
  }
  const num = Number(rawLimit);
  if (Number.isFinite(num) && num >= 0) {
    return String(Math.floor(num));
  }
  return String(rawLimit).trim();
}

export function normalizeFeatureQuotaRule(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const featureKey = String(
    raw.feature_key ?? raw.featureKey ?? raw.feature ?? raw.identifier ?? ''
  ).trim();
  const planName = String(
    raw.plan_name ?? raw.planName ?? raw.plan ?? raw.plan_code ?? raw.planCode ?? ''
  ).trim();
  const planCode = String(
    raw.plan_code ?? raw.planCode ?? planName.toLowerCase().replace(/\s+/g, '_')
  )
    .trim()
    .toLowerCase();

  if (!featureKey || !planName) return null;

  const id = String(raw.id ?? `${featureKey}::${planCode || idx}`).trim();
  const status = normalizeEntitlementStatus(raw.status ?? raw.enabled, raw.is_enabled ?? raw.isEnabled);
  const period = normalizeQuotaPeriod(raw.quota_period ?? raw.quotaPeriod ?? raw.period);
  const limit = normalizeQuotaLimitDisplay(
    raw.quota_limit ?? raw.quotaLimit ?? raw.limit,
    period,
    status
  );

  const updatedLabel =
    raw.updated_label ??
    raw.updatedLabel ??
    formatShortUpdatedLabel(
      raw.updated_at ?? raw.updatedAt ?? raw.last_updated ?? raw.lastUpdated,
      raw.updated_by ?? raw.updatedBy
    );

  return {
    id,
    featureKey,
    planCode,
    planName,
    status,
    limit,
    period,
    updatedLabel,
  };
}

export function normalizeEntitlementAuditEntry(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  return {
    id: String(raw.id ?? `aud-${idx}`),
    timestampUtc: formatAuditTimestampUtc(
      raw.created_at ?? raw.createdAt ?? raw.timestamp ?? raw.changed_at
    ),
    administrator: String(
      raw.administrator ?? raw.admin_name ?? raw.adminName ?? raw.actor ?? 'Administrator'
    ).trim(),
    policyScope: String(
      raw.policy_scope ?? raw.policyScope ?? raw.scope ?? raw.target ?? 'Entitlement Policy'
    ).trim(),
    auditNote: String(
      raw.audit_note ?? raw.auditNote ?? raw.note ?? raw.change_reason ?? raw.reason ?? '—'
    ).trim(),
  };
}

/**
 * Normalizes GET /api/v1/admin/features-quotas payload.
 * Returns null if no valid rules array is present so the UI surfaces an honest server error.
 */
export function normalizeFeatureQuotaResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawRules = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.rules)
        ? root.rules
        : Array.isArray(root.entitlements)
          ? root.entitlements
          : Array.isArray(root.items)
            ? root.items
            : null;

  if (!rawRules) return null;

  const rawAudit =
    (Array.isArray(root.audit_log) && root.audit_log) ||
    (Array.isArray(root.auditLog) && root.auditLog) ||
    (Array.isArray(root.audit_history) && root.audit_history) ||
    (Array.isArray(root.history) && root.history) ||
    [];

  const policyVersion = String(
    root.policy_version ?? root.policyVersion ?? root.version ?? ''
  ).trim();

  return {
    policyVersion: policyVersion || null,
    rules: rawRules.map(normalizeFeatureQuotaRule).filter(Boolean),
    auditLog: rawAudit.map(normalizeEntitlementAuditEntry).filter(Boolean),
  };
}

/**
 * Computes the list of rules modified between the baseline server snapshot and the working draft.
 */
export function diffFeatureQuotaRules(baselineRules = [], draftRules = []) {
  const baselineById = new Map(baselineRules.map((rule) => [rule.id, rule]));
  const diffs = [];

  for (const draft of draftRules) {
    const base = baselineById.get(draft.id);
    if (!base) continue;

    const changed =
      base.status !== draft.status ||
      String(base.limit).trim() !== String(draft.limit).trim() ||
      base.period !== draft.period;

    if (changed) {
      diffs.push({
        id: draft.id,
        featureKey: draft.featureKey,
        planCode: draft.planCode,
        planName: draft.planName,
        previous: {
          status: base.status,
          limit: base.limit,
          period: base.period,
        },
        next: {
          status: draft.status,
          limit: String(draft.limit).trim(),
          period: draft.period,
        },
      });
    }
  }

  return diffs;
}

/**
 * Validates a single edited entitlement/quota rule and builds its normalized API representation.
 */
export function validateFeatureQuotaRule(rule) {
  const status = String(rule?.status ?? '').trim();
  const period = String(rule?.period ?? '').trim();
  const limitStr = String(rule?.limit ?? '').trim();
  const limitLower = limitStr.toLowerCase();

  if (!SUPPORTED_ENTITLEMENT_STATUSES.includes(status)) {
    return {
      isValid: false,
      error: 'Status must be Enabled or Disabled.',
    };
  }

  if (!SUPPORTED_QUOTA_PERIODS.includes(period)) {
    return {
      isValid: false,
      error: 'Select a supported quota period.',
    };
  }

  if (status === 'Disabled') {
    if (limitStr !== '0') {
      return {
        isValid: false,
        error: 'Disabled features must have a quota limit of 0.',
      };
    }
    if (period !== 'None') {
      return {
        isValid: false,
        error: 'Disabled features must use the None quota period.',
      };
    }
    return {
      isValid: true,
      error: null,
      payload: {
        id: rule.id,
        feature_key: rule.featureKey,
        plan_code: rule.planCode,
        is_enabled: false,
        quota_limit: 0,
        quota_period: 'none',
      },
    };
  }

  // Enabled feature rules
  if (period === 'None') {
    return {
      isValid: false,
      error: 'Enabled features must specify Daily, Weekly, Monthly, or Unlimited.',
    };
  }

  if (period === 'Unlimited' || limitLower === 'unlimited') {
    if (period !== 'Unlimited' || limitLower !== 'unlimited') {
      return {
        isValid: false,
        error: 'Unlimited entitlements must set both Quota Limit and Quota Period to Unlimited.',
      };
    }
    return {
      isValid: true,
      error: null,
      payload: {
        id: rule.id,
        feature_key: rule.featureKey,
        plan_code: rule.planCode,
        is_enabled: true,
        quota_limit: null,
        quota_period: 'unlimited',
      },
    };
  }

  if (!POSITIVE_INT_REGEX.test(limitStr)) {
    return {
      isValid: false,
      error: 'Quota limit must be a positive whole number (e.g. 3, 50, 300) or Unlimited.',
    };
  }

  const parsedLimit = Number(limitStr);
  if (!Number.isSafeInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > MAX_QUOTA_LIMIT) {
    return {
      isValid: false,
      error: `Quota limit must be between 1 and ${MAX_QUOTA_LIMIT.toLocaleString('en-US')}.`,
    };
  }

  return {
    isValid: true,
    error: null,
    payload: {
      id: rule.id,
      feature_key: rule.featureKey,
      plan_code: rule.planCode,
      is_enabled: true,
      quota_limit: parsedLimit,
      quota_period: period.toLowerCase(),
    },
  };
}

/**
 * Validates all modified entitlement rules before opening the Publish Confirmation Panel.
 */
export function validateFeatureQuotaChanges(baselineRules = [], draftRules = []) {
  const diffs = diffFeatureQuotaRules(baselineRules, draftRules);
  if (diffs.length === 0) {
    return {
      isValid: false,
      hasChanges: false,
      rowErrors: {},
      diffs: [],
      changesPayload: [],
    };
  }

  const rowErrors = {};
  const changesPayload = [];

  for (const diff of diffs) {
    const check = validateFeatureQuotaRule({
      id: diff.id,
      featureKey: diff.featureKey,
      planCode: diff.planCode,
      status: diff.next.status,
      limit: diff.next.limit,
      period: diff.next.period,
    });

    if (!check.isValid) {
      rowErrors[diff.id] = check.error;
    } else {
      changesPayload.push(check.payload);
    }
  }

  return {
    isValid: Object.keys(rowErrors).length === 0,
    hasChanges: true,
    rowErrors,
    diffs,
    changesPayload,
  };
}

/**
 * Validates the mandatory audit note required to publish entitlement policy updates.
 */
export function validateEntitlementAuditNote(rawNote) {
  const trimmed = String(rawNote ?? '').trim();
  if (trimmed.length < MIN_AUDIT_NOTE_LENGTH) {
    return {
      isValid: false,
      error: `Please provide a brief audit note (at least ${MIN_AUDIT_NOTE_LENGTH} characters) for this entitlement change.`,
      value: trimmed,
    };
  }
  if (trimmed.length > MAX_AUDIT_NOTE_LENGTH) {
    return {
      isValid: false,
      error: `Audit note must be ${MAX_AUDIT_NOTE_LENGTH} characters or fewer.`,
      value: trimmed,
    };
  }
  return {
    isValid: true,
    error: null,
    value: trimmed,
  };
}
