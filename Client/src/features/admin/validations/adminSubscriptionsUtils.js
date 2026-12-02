/**
 * Pure normalization, secret redaction, filtering, pagination, and audit validation utilities
 * for Screen 60 — Admin Subscriptions & Payment Events (`/admin/subscriptions`).
 */

export const ADMIN_EVENTS_PAGE_SIZE = 10;

export const SUPPORTED_PAYMENT_STATUSES = ['Succeeded', 'Failed', 'Pending'];
export const SUPPORTED_WEBHOOK_STATUSES = ['Processed', 'Failed', 'Duplicate', 'Retrying'];
export const DEFAULT_PAYMENT_PROVIDERS = ['Stripe', 'PayPal', 'Apple Pay'];

const MIN_AUDIT_NOTE_LENGTH = 5;
const MAX_AUDIT_NOTE_LENGTH = 300;

const SECRET_TOKEN_REGEX =
  /\b(?:sk_(?:live|test)_[A-Za-z0-9]+|pk_(?:live|test)_[A-Za-z0-9]+|whsec_[A-Za-z0-9]+|rk_(?:live|test)_[A-Za-z0-9]+|Bearer\s+[A-Za-z0-9._-]+)\b/gi;
const CARD_PAN_REGEX = /\b(?:\d[ -]*?){13,19}\b/g;

/**
 * Defensively redacts any accidentally leaked provider API keys, webhook signing secrets,
 * bearer tokens, or card PAN sequences before displaying lifecycle traces in the admin UI.
 */
export function sanitizePaymentTrace(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(SECRET_TOKEN_REGEX, '[redacted-secret]')
    .replace(CARD_PAN_REGEX, '[redacted-pan]')
    .trim();
}

function formatUtcEventTimestamp(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(d);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${datePart}, ${hh}:${mm}:${ss}`;
}

export function normalizePaymentStatus(rawStatus) {
  const val = String(rawStatus ?? '')
    .trim()
    .toLowerCase();
  if (['succeeded', 'success', 'paid', 'settled', 'completed'].includes(val)) {
    return 'Succeeded';
  }
  if (['failed', 'declined', 'error', 'refunded_failed', 'canceled', 'cancelled'].includes(val)) {
    return 'Failed';
  }
  return 'Pending';
}

export function normalizeWebhookStatus(rawStatus) {
  const val = String(rawStatus ?? '')
    .trim()
    .toLowerCase();
  if (['processed', 'verified', 'ok', '200', 'succeeded'].includes(val)) {
    return 'Processed';
  }
  if (['failed', 'error', 'dead_letter', 'rejected'].includes(val)) {
    return 'Failed';
  }
  if (['duplicate', 'deduplicated', 'idempotent_skip'].includes(val)) {
    return 'Duplicate';
  }
  return 'Retrying';
}

export function formatEventAmount(amountCents, amountDecimal, currency = 'USD') {
  const curr = String(currency || 'USD')
    .trim()
    .toUpperCase();
  let major = null;
  if (amountCents !== undefined && amountCents !== null && Number.isFinite(Number(amountCents))) {
    major = Number(amountCents) / 100;
  } else if (
    amountDecimal !== undefined &&
    amountDecimal !== null &&
    Number.isFinite(Number(amountDecimal))
  ) {
    major = Number(amountDecimal);
  }
  if (major === null) return `— ${curr}`;

  try {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: curr,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
    return `${formatted} ${curr}`;
  } catch {
    return `${major.toFixed(2)} ${curr}`;
  }
}

export function normalizePaymentEventRecord(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const transactionRef = String(
    raw.transaction_ref ?? raw.transactionRef ?? raw.txn_id ?? raw.txn ?? raw.id ?? ''
  ).trim();
  const subscriptionId = String(
    raw.subscription_id ?? raw.subscriptionId ?? raw.sub_id ?? raw.sub ?? ''
  ).trim();

  if (!transactionRef && !subscriptionId) return null;

  const userId = String(raw.user_id ?? raw.userId ?? raw.user ?? '').trim();
  const planTier = String(
    raw.plan_name ?? raw.planName ?? raw.tier ?? raw.plan_code ?? raw.planCode ?? 'Subscription'
  ).trim();
  const subscriptionStatus = String(
    raw.subscription_status ?? raw.subscriptionStatus ?? ''
  )
    .trim()
    .toUpperCase();
  const provider = String(raw.provider ?? raw.gateway ?? 'Unknown').trim();
  const currency = String(raw.currency ?? 'USD')
    .trim()
    .toUpperCase();

  const amountLabel = formatEventAmount(
    raw.amount_cents ?? raw.amountCents,
    raw.amount ?? raw.price,
    currency
  );

  const paymentStatus = normalizePaymentStatus(raw.payment_status ?? raw.paymentStatus ?? raw.payment);
  const webhookStatus = normalizeWebhookStatus(raw.webhook_status ?? raw.webhookStatus ?? raw.webhook);
  const webhookHttpStatus = raw.webhook_http_status ?? raw.webhookHttpStatus ?? null;
  const timestampUtc = formatUtcEventTimestamp(
    raw.created_at ?? raw.createdAt ?? raw.occurred_at ?? raw.timestamp ?? raw.time
  );
  const trace = sanitizePaymentTrace(
    raw.lifecycle_trace ?? raw.lifecycleTrace ?? raw.trace ?? raw.failure_reason ?? ''
  );
  const idempotencyKey = sanitizePaymentTrace(raw.idempotency_key ?? raw.idempotencyKey ?? '');

  return {
    id: String(raw.id ?? transactionRef ?? `evt-${idx}`),
    subscriptionId: subscriptionId || '—',
    subscriptionStatus: subscriptionStatus || null,
    userId: userId || null,
    planTier,
    transactionRef: transactionRef || String(raw.id ?? `evt-${idx}`),
    provider,
    currency,
    amountLabel,
    paymentStatus,
    webhookStatus,
    webhookHttpStatus: webhookHttpStatus ? String(webhookHttpStatus) : null,
    timestampUtc,
    trace,
    idempotencyKey: idempotencyKey || null,
  };
}

export function normalizeSubscriptionsSummary(rawSummary) {
  if (!rawSummary || typeof rawSummary !== 'object') {
    return {
      activeSubscriptions: null,
      failedPayments7d: null,
      duplicateWebhooks: null,
      webhookFailures: null,
    };
  }

  const toCount = (val) =>
    val !== undefined && val !== null && Number.isFinite(Number(val)) ? Number(val) : null;

  return {
    activeSubscriptions: toCount(
      rawSummary.active_subscriptions ?? rawSummary.activeSubscriptions
    ),
    failedPayments7d: toCount(
      rawSummary.failed_payments_7d ?? rawSummary.failedPayments7d ?? rawSummary.failed_payments
    ),
    duplicateWebhooks: toCount(rawSummary.duplicate_webhooks ?? rawSummary.duplicateWebhooks),
    webhookFailures: toCount(rawSummary.webhook_failures ?? rawSummary.webhookFailures),
  };
}

/**
 * Normalizes GET /api/v1/admin/subscriptions/events response (supports server-paginated and array envelopes).
 */
export function normalizeSubscriptionsEventsResponse(
  rawPayload,
  { fallbackPage = 1, fallbackPageSize = ADMIN_EVENTS_PAGE_SIZE } = {}
) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawEvents = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.events)
        ? root.events
        : Array.isArray(root.items)
          ? root.items
          : Array.isArray(root.transactions)
            ? root.transactions
            : null;

  if (!rawEvents) return null;

  const events = rawEvents.map(normalizePaymentEventRecord).filter(Boolean);
  const summary = normalizeSubscriptionsSummary(root.summary ?? root.kpis ?? root.stats);

  const meta = root.pagination ?? root.meta ?? null;
  const isServerPaginated = Boolean(
    meta &&
      (meta.total !== undefined ||
        meta.totalItems !== undefined ||
        meta.total_items !== undefined ||
        meta.totalPages !== undefined ||
        meta.total_pages !== undefined)
  );

  const pageSize = Math.max(
    1,
    Number(meta?.pageSize ?? meta?.page_size ?? meta?.limit ?? fallbackPageSize) || fallbackPageSize
  );
  const totalItems = isServerPaginated
    ? Math.max(0, Number(meta?.totalItems ?? meta?.total_items ?? meta?.total ?? events.length) || 0)
    : events.length;
  const totalPages = Math.max(
    1,
    Number(meta?.totalPages ?? meta?.total_pages ?? Math.ceil(totalItems / pageSize)) || 1
  );
  const page = Math.min(
    totalPages,
    Math.max(1, Number(meta?.page ?? meta?.currentPage ?? fallbackPage) || 1)
  );

  return {
    summary,
    events,
    isServerPaginated,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Client-side fallback filtering and pagination when the backend returns a full unpaginated array.
 */
export function applyClientEventsFilterAndPagination(
  events = [],
  {
    search = '',
    paymentStatus = 'all',
    webhookStatus = 'all',
    provider = 'all',
    page = 1,
    pageSize = ADMIN_EVENTS_PAGE_SIZE,
  } = {}
) {
  const q = String(search ?? '')
    .trim()
    .toLowerCase();

  const filtered = events.filter((ev) => {
    const matchSearch =
      !q ||
      ev.transactionRef.toLowerCase().includes(q) ||
      ev.subscriptionId.toLowerCase().includes(q) ||
      (ev.userId && ev.userId.toLowerCase().includes(q));
    const matchPay = paymentStatus === 'all' || ev.paymentStatus === paymentStatus;
    const matchWebhook = webhookStatus === 'all' || ev.webhookStatus === webhookStatus;
    const matchProvider =
      provider === 'all' || ev.provider.toLowerCase() === String(provider).toLowerCase();
    return matchSearch && matchPay && matchWebhook && matchProvider;
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const startIdx = (safePage - 1) * pageSize;

  return {
    events: filtered.slice(startIdx, startIdx + pageSize),
    pagination: {
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Determines whether a payment/webhook event is eligible for audited server-side provider
 * reconciliation or webhook replay (never manual override to Succeeded).
 */
export function isEligibleForProviderReconciliation(event) {
  if (!event) return false;
  return (
    event.paymentStatus === 'Pending' ||
    event.webhookStatus === 'Failed' ||
    event.webhookStatus === 'Retrying'
  );
}

/**
 * Validates the mandatory audit note before triggering provider reconciliation / webhook replay.
 */
export function validateReconcileAuditNote(rawNote) {
  const trimmed = String(rawNote ?? '').trim();
  if (trimmed.length < MIN_AUDIT_NOTE_LENGTH) {
    return {
      isValid: false,
      error: `Provide a factual audit note (at least ${MIN_AUDIT_NOTE_LENGTH} characters) before requesting provider verification.`,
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
