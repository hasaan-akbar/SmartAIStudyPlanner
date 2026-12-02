/**
 * Pure Administration Dashboard aggregation normalization, privacy sanitization,
 * and status presentation utilities (Screen 55).
 *
 * Security & Privacy Rules:
 * - Never exposes student-private PII (emails, phone numbers, academic notes) in aggregated widgets.
 * - Revenue figures are strictly withheld unless `ledgerVerified === true` from the backend.
 */

export const ADMIN_REPORTING_PERIODS = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
];

const EMAIL_PII_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const LONG_DIGIT_PII_PATTERN = /\b(?:\+?\d[\d\s()-]{8,}\d)\b/g;

function toNonNegativeInt(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.round(num));
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function formatAdminCount(value, fallback = '—') {
  const num = toNonNegativeInt(value);
  if (num === null) return fallback;
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatAdminSignedDelta(value) {
  const num = toFiniteNumber(value);
  if (num === null) return null;
  const rounded = Math.round(num);
  const formatted = new Intl.NumberFormat('en-US').format(Math.abs(rounded));
  return rounded >= 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatAdminPercent(value, fallback = '—') {
  const num = toFiniteNumber(value);
  if (num === null) return fallback;
  const clamped = Math.min(100, Math.max(0, num));
  return `${clamped.toFixed(1)}%`;
}

export function formatAdminRevenue(amountCents, amountMajor, currency = 'USD') {
  const normalizedCurrency = String(currency || 'USD')
    .trim()
    .toUpperCase();

  let major = null;
  if (toFiniteNumber(amountCents) !== null) {
    major = Number(amountCents) / 100;
  } else if (toFiniteNumber(amountMajor) !== null) {
    major = Number(amountMajor);
  }
  if (major === null) return null;

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: normalizedCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${normalizedCurrency} ${major.toFixed(2)}`;
  }
}

export function formatAuditTimestampUtc(isoStr) {
  if (!isoStr) return '—';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return String(isoStr);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(date);
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${datePart}, ${hh}:${mm}`;
}

/**
 * Redacts accidental student PII (emails, phone numbers) from admin audit targets/actions
 * so aggregated overview widgets only surface opaque IDs and operational labels.
 */
export function sanitizeAggregateText(value, fallback = '—') {
  const raw = String(value ?? '').trim();
  if (!raw) return fallback;
  const redacted = raw
    .replace(EMAIL_PII_PATTERN, '[redacted]')
    .replace(LONG_DIGIT_PII_PATTERN, '[redacted]')
    .trim();
  return redacted || fallback;
}

export function getApiErrorStatusPresentation(rawStatus) {
  const normalized = String(rawStatus ?? '')
    .trim()
    .toLowerCase();

  if (['investigating', 'open', 'active', 'degraded'].includes(normalized)) {
    return {
      label: rawStatus ? String(rawStatus).trim() : 'Investigating',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
    };
  }
  if (['critical', 'failing', 'outage'].includes(normalized)) {
    return {
      label: rawStatus ? String(rawStatus).trim() : 'Critical',
      badgeClass: 'bg-soft-red text-on-soft-red',
    };
  }
  if (['mitigated', 'resolved', 'healthy', 'ok'].includes(normalized)) {
    return {
      label: rawStatus ? String(rawStatus).trim() : 'Resolved',
      badgeClass: 'bg-soft-green text-on-soft-green',
    };
  }
  return {
    label: rawStatus ? String(rawStatus).trim() : 'Expected',
    badgeClass: 'bg-surface-subtle text-primary-navy',
  };
}

export function getPaymentEventStatePresentation(rawState) {
  const normalized = String(rawState ?? '')
    .trim()
    .toLowerCase();

  if (['verified', 'succeeded', 'processed', 'ok'].includes(normalized)) {
    return {
      label: rawState ? String(rawState).trim() : 'Verified',
      badgeClass: 'bg-soft-green text-on-soft-green',
    };
  }
  if (['retrying', 'failed', 'error', 'rejected'].includes(normalized)) {
    return {
      label: rawState ? String(rawState).trim() : 'Retrying',
      badgeClass: 'bg-soft-red text-on-soft-red',
    };
  }
  if (['recorded', 'pending', 'queued', 'warning'].includes(normalized)) {
    return {
      label: rawState ? String(rawState).trim() : 'Recorded',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
    };
  }
  return {
    label: rawState ? String(rawState).trim() : 'Neutral',
    badgeClass: 'bg-surface-subtle text-primary-navy',
  };
}

function formatReportingWindow(root) {
  const explicit = String(
    root.reporting_window_label ?? root.reportingWindowLabel ?? root.window_label ?? ''
  ).trim();
  if (explicit) return explicit;

  const startIso = root.period_start ?? root.periodStart ?? null;
  const endIso = root.period_end ?? root.periodEnd ?? null;
  if (startIso && endIso) {
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const startFmt = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: '2-digit',
        timeZone: 'UTC',
      }).format(start);
      const endFmt = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(end);
      return `${startFmt} – ${endFmt} (UTC)`;
    }
  }
  return 'Current reporting period (UTC)';
}

/**
 * Normalizes protected GET /api/v1/admin/dashboard/overview payloads.
 * Returns null if no verifiable operational sections are present.
 */
export function normalizeAdminDashboardOverview(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const usersRaw = root.users ?? root.user_metrics ?? root.userMetrics ?? null;
  const subsRaw = root.subscriptions ?? root.subscription_metrics ?? root.subscriptionMetrics ?? null;
  const revRaw = root.revenue ?? root.financial_ledger ?? root.financialLedger ?? null;
  const aiRaw = root.ai_usage ?? root.aiUsage ?? null;
  const errorsRaw = root.api_errors ?? root.apiErrors ?? null;
  const eventsRaw = root.payment_events ?? root.paymentEvents ?? null;
  const activityRaw = root.recent_activity ?? root.recentActivity ?? root.audit_events ?? null;

  const hasAnySection = Boolean(
    usersRaw || subsRaw || revRaw || aiRaw || errorsRaw || eventsRaw || activityRaw
  );
  if (!hasAnySection) return null;

  // Users KPI
  const totalUsers = toNonNegativeInt(usersRaw?.total ?? usersRaw?.registered_total);
  const activeUsers = toNonNegativeInt(usersRaw?.active ?? usersRaw?.active_count);
  const suspendedUsers = toNonNegativeInt(usersRaw?.suspended ?? usersRaw?.suspended_count);
  const computedActivePct =
    toFiniteNumber(usersRaw?.active_percent ?? usersRaw?.activePercent) ??
    (totalUsers && activeUsers !== null ? (activeUsers / totalUsers) * 100 : null);

  // Subscriptions KPI
  const freeCount = toNonNegativeInt(subsRaw?.free ?? subsRaw?.free_count);
  const premiumCount = toNonNegativeInt(subsRaw?.premium ?? subsRaw?.premium_count);
  const subDenominator =
    freeCount !== null && premiumCount !== null ? freeCount + premiumCount : totalUsers;
  const freePct =
    toFiniteNumber(subsRaw?.free_percent ?? subsRaw?.freePercent) ??
    (subDenominator && freeCount !== null ? (freeCount / subDenominator) * 100 : null);
  const premiumPct =
    toFiniteNumber(subsRaw?.premium_percent ?? subsRaw?.premiumPercent) ??
    (subDenominator && premiumCount !== null ? (premiumCount / subDenominator) * 100 : null);

  // Revenue KPI (withheld unless backend explicitly verifies ledger sync)
  const ledgerVerified = Boolean(revRaw?.ledger_verified ?? revRaw?.ledgerVerified ?? false);
  const revenueCurrency =
    String(revRaw?.currency ?? 'USD')
      .trim()
      .toUpperCase() || 'USD';
  const formattedRevenue = ledgerVerified
    ? formatAdminRevenue(
        revRaw?.amount_cents ?? revRaw?.amountCents,
        revRaw?.amount,
        revenueCurrency
      )
    : null;

  // API Error Summaries
  const rawErrorItems = Array.isArray(errorsRaw)
    ? errorsRaw
    : Array.isArray(errorsRaw?.items)
      ? errorsRaw.items
      : Array.isArray(errorsRaw?.summaries)
        ? errorsRaw.summaries
        : [];
  const apiErrorItems = rawErrorItems
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: String(item.id ?? `${item.endpoint ?? 'ep'}-${idx}`),
      endpoint: sanitizeAggregateText(item.endpoint ?? item.route ?? item.path, 'Unknown endpoint'),
      code: sanitizeAggregateText(item.code ?? item.status_code ?? item.error_label, 'Error'),
      count: toNonNegativeInt(item.count ?? item.occurrences) ?? 0,
      status: String(item.status ?? item.state ?? 'Expected').trim(),
    }));
  const totalErrorsInPeriod =
    toNonNegativeInt(errorsRaw?.total ?? errorsRaw?.total_in_period ?? errorsRaw?.totalInPeriod) ??
    apiErrorItems.reduce((sum, item) => sum + item.count, 0);

  // Payment Webhook Event Status
  const rawPaymentEvents = Array.isArray(eventsRaw)
    ? eventsRaw
    : Array.isArray(eventsRaw?.items)
      ? eventsRaw.items
      : [];
  const paymentEventItems = rawPaymentEvents
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: String(item.id ?? `${item.event_type ?? item.eventType ?? 'evt'}-${idx}`),
      eventType: sanitizeAggregateText(item.event_type ?? item.eventType ?? item.type, 'event'),
      count: toNonNegativeInt(item.count) ?? 0,
      state: String(item.state ?? item.status ?? 'Neutral').trim(),
    }));

  // Recent Admin Activity (strictly sanitized — never exposes student PII)
  const rawActivity = Array.isArray(activityRaw)
    ? activityRaw
    : Array.isArray(activityRaw?.items)
      ? activityRaw.items
      : [];
  const recentAdminActivity = rawActivity
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: String(item.id ?? `act-${idx}`),
      timestampUtc: formatAuditTimestampUtc(item.created_at ?? item.createdAt ?? item.timestamp),
      administrator: sanitizeAggregateText(
        item.administrator ?? item.admin_name ?? item.adminName ?? item.actor,
        'Administrator'
      ),
      action: sanitizeAggregateText(item.action ?? item.summary, 'Administrative action'),
      target: sanitizeAggregateText(item.target ?? item.target_ref ?? item.targetRef, '—'),
    }));

  return {
    reportingWindowLabel: formatReportingWindow(root),
    users: {
      total: totalUsers,
      periodDeltaLabel: formatAdminSignedDelta(
        usersRaw?.period_delta ?? usersRaw?.periodDelta ?? usersRaw?.new_in_period
      ),
      emailVerified: toNonNegativeInt(
        usersRaw?.email_verified ?? usersRaw?.emailVerified ?? usersRaw?.verified_count
      ),
      active: activeUsers,
      activePercentLabel: formatAdminPercent(computedActivePct),
      suspended: suspendedUsers,
    },
    subscriptions: {
      free: freeCount,
      freePercentLabel: formatAdminPercent(freePct),
      premium: premiumCount,
      premiumPercentLabel: formatAdminPercent(premiumPct),
      pendingOrPastDue: toNonNegativeInt(
        subsRaw?.pending_or_past_due ?? subsRaw?.pendingOrPastDue ?? subsRaw?.at_risk_count
      ),
    },
    revenue: {
      ledgerVerified,
      formattedAmount: formattedRevenue,
      currency: revenueCurrency,
      settlementNote: sanitizeAggregateText(
        revRaw?.settlement_note ?? revRaw?.settlementNote,
        `${revenueCurrency} · Settled via payment webhooks`
      ),
    },
    aiUsage: {
      planGenerations: toNonNegativeInt(aiRaw?.plan_generations ?? aiRaw?.planGenerations),
      assistantPrompts: toNonNegativeInt(aiRaw?.assistant_prompts ?? aiRaw?.assistantPrompts),
      quotaLimitHits: toNonNegativeInt(aiRaw?.quota_limit_hits ?? aiRaw?.quotaLimitHits),
      completionRateLabel: formatAdminPercent(aiRaw?.completion_rate ?? aiRaw?.completionRate),
      freeTierShareLabel: formatAdminPercent(aiRaw?.free_tier_share ?? aiRaw?.freeTierShare),
      premiumTierShareLabel: formatAdminPercent(
        aiRaw?.premium_tier_share ?? aiRaw?.premiumTierShare
      ),
    },
    apiErrors: {
      totalInPeriod: totalErrorsInPeriod,
      items: apiErrorItems,
    },
    paymentEvents: paymentEventItems,
    recentAdminActivity,
  };
}
