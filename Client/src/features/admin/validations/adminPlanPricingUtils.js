/**
 * Pure Admin Plan & Pricing Configuration normalization, validation, and payload helpers (Screen 58).
 * Ensures exact integer-cent persistence, immutable plan_code protection on edits to preserve
 * historical transactions, and alignment with public pricing & checkout plan catalogs.
 */

export const SUPPORTED_PLAN_CURRENCIES = ['USD', 'EUR', 'GBP'];
export const SUPPORTED_BILLING_INTERVALS = ['Monthly', 'Annual', 'Semester', 'None'];
export const SUPPORTED_PLAN_STATUSES = ['Active', 'Inactive'];

const PLAN_CODE_PATTERN = /^[a-z0-9_]{3,64}$/;
const MAX_PRICE_MAJOR = 9999.99;
const MAX_CHANGE_NOTE_LENGTH = 300;

function formatHistoryTimestampUtc(isoStr) {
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

export function normalizeBillingIntervalLabel(rawInterval) {
  const val = String(rawInterval ?? '')
    .trim()
    .toLowerCase();
  if (val === 'month' || val === 'monthly') return 'Monthly';
  if (val === 'year' || val === 'yearly' || val === 'annual') return 'Annual';
  if (val === 'semester') return 'Semester';
  if (val === 'none' || val === '') return 'None';
  return val.charAt(0).toUpperCase() + val.slice(1);
}

export function normalizePlanCatalogStatus(rawStatus, isActiveFlag) {
  if (typeof isActiveFlag === 'boolean') {
    return isActiveFlag ? 'Active' : 'Inactive';
  }
  const val = String(rawStatus ?? 'Active')
    .trim()
    .toLowerCase();
  if (['inactive', 'archived', 'disabled', 'retired'].includes(val)) {
    return 'Inactive';
  }
  return 'Active';
}

export function normalizeAdminPlanRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const code = String(raw.plan_code ?? raw.planCode ?? raw.code ?? '')
    .trim()
    .toLowerCase();
  const name = String(raw.name ?? raw.plan_name ?? raw.planName ?? '').trim();
  if (!code && !name) return null;

  const id = String(raw.id ?? raw.plan_id ?? raw.planId ?? code).trim();

  let amountCents = 0;
  if (raw.amount_cents !== undefined && raw.amount_cents !== null && Number.isFinite(Number(raw.amount_cents))) {
    amountCents = Math.max(0, Math.round(Number(raw.amount_cents)));
  } else if (
    raw.amountCents !== undefined &&
    raw.amountCents !== null &&
    Number.isFinite(Number(raw.amountCents))
  ) {
    amountCents = Math.max(0, Math.round(Number(raw.amountCents)));
  } else if (raw.price !== undefined && raw.price !== null && Number.isFinite(Number(raw.price))) {
    amountCents = Math.max(0, Math.round(Number(raw.price) * 100));
  }

  const currency =
    String(raw.currency ?? 'USD')
      .trim()
      .toUpperCase() || 'USD';

  const interval = normalizeBillingIntervalLabel(
    raw.billing_interval ?? raw.billingInterval ?? raw.billing_cycle ?? raw.billingCycle ?? raw.interval
  );

  const status = normalizePlanCatalogStatus(raw.status, raw.is_active ?? raw.isActive);

  return {
    id,
    name: name || code,
    code: code || id,
    amountCents,
    priceDecimal: (amountCents / 100).toFixed(2),
    currency,
    interval,
    status,
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null,
  };
}

export function normalizePlanConfigHistoryItem(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  return {
    id: String(raw.id ?? `cfg-${idx}`),
    timestampUtc: formatHistoryTimestampUtc(
      raw.created_at ?? raw.createdAt ?? raw.timestamp ?? raw.changed_at
    ),
    administrator: String(
      raw.administrator ?? raw.admin_name ?? raw.adminName ?? raw.actor ?? 'Administrator'
    ).trim(),
    planCode: String(raw.plan_code ?? raw.planCode ?? raw.target ?? '—').trim(),
    summary: String(raw.change_summary ?? raw.changeSummary ?? raw.summary ?? raw.reason ?? '—').trim(),
  };
}

/**
 * Normalizes GET /api/v1/admin/plans response containing plans list + optional audit history.
 */
export function normalizeAdminPlansResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawPlans = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.plans)
        ? root.plans
        : Array.isArray(root.items)
          ? root.items
          : null;

  if (!rawPlans) return null;

  const rawHistory =
    (Array.isArray(root.history) && root.history) ||
    (Array.isArray(root.configuration_history) && root.configuration_history) ||
    (Array.isArray(root.configurationHistory) && root.configurationHistory) ||
    (Array.isArray(root.audit_history) && root.audit_history) ||
    [];

  return {
    plans: rawPlans.map(normalizeAdminPlanRecord).filter(Boolean),
    history: rawHistory.map(normalizePlanConfigHistoryItem).filter(Boolean),
  };
}

/**
 * Validates Create / Edit Plan form values before displaying Publish Confirmation.
 */
export function validateAdminPlanForm(values = {}, { existingPlans = [], editingPlanId = null } = {}) {
  const name = String(values.name ?? '').trim();
  const code = String(values.code ?? '')
    .trim()
    .toLowerCase();
  const priceStr = String(values.price ?? '').trim();
  const currency = String(values.currency ?? 'USD')
    .trim()
    .toUpperCase();
  const interval = String(values.interval ?? 'Monthly').trim();
  const status = String(values.status ?? 'Active').trim();
  const changeNote = String(values.changeNote ?? '').trim();
  const confirmedBusinessRules = Boolean(values.confirmedBusinessRules);

  const errors = {};

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Plan name must be between 2 and 80 characters.';
  }

  if (!PLAN_CODE_PATTERN.test(code)) {
    errors.code = 'Plan code must be 3–64 lowercase letters, numbers, or underscores.';
  } else {
    const duplicate = existingPlans.find(
      (p) => p.code.toLowerCase() === code && (!editingPlanId || p.id !== editingPlanId)
    );
    if (duplicate) {
      errors.code = `Plan code "${code}" is already configured. Choose a unique code to preserve historical records.`;
    }
  }

  const parsedPrice = Number(priceStr);
  const validDecimals = /^\d+(\.\d{1,2})?$/.test(priceStr);
  if (
    !priceStr ||
    !validDecimals ||
    !Number.isFinite(parsedPrice) ||
    parsedPrice < 0 ||
    parsedPrice > MAX_PRICE_MAJOR
  ) {
    errors.price = `Enter a valid non-negative price up to ${MAX_PRICE_MAJOR.toFixed(2)} (max 2 decimal places).`;
  }

  if (!SUPPORTED_PLAN_CURRENCIES.includes(currency)) {
    errors.currency = 'Select a supported billing currency.';
  }

  if (!SUPPORTED_BILLING_INTERVALS.includes(interval)) {
    errors.interval = 'Select a supported billing interval.';
  } else if (Number.isFinite(parsedPrice) && parsedPrice > 0 && interval === 'None') {
    errors.interval = 'Paid plans must specify a recurring billing interval (Monthly, Annual, or Semester).';
  }

  if (!SUPPORTED_PLAN_STATUSES.includes(status)) {
    errors.status = 'Select Active or Inactive catalog status.';
  }

  if (changeNote.length > MAX_CHANGE_NOTE_LENGTH) {
    errors.changeNote = `Audit change note must be ${MAX_CHANGE_NOTE_LENGTH} characters or fewer.`;
  }

  if (!confirmedBusinessRules) {
    errors.confirmedBusinessRules =
      'Confirm that this configuration change applies to future subscription operations.';
  }

  const amountCents = Number.isFinite(parsedPrice) ? Math.round(parsedPrice * 100) : 0;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    payload: {
      name,
      plan_code: code,
      amount_cents: amountCents,
      priceDecimal: (amountCents / 100).toFixed(2),
      currency,
      billing_interval: interval.toLowerCase(),
      intervalLabel: interval,
      status: status.toUpperCase(),
      statusLabel: status,
      is_active: status === 'Active',
      ...(changeNote ? { change_reason: changeNote } : {}),
    },
  };
}
