/**
 * Pure telemetry normalization, strict PII/secret redaction, filtering, and pagination
 * utilities for Screen 61 — Admin AI Usage & Error Logs (`/admin/ai-usage`).
 *
 * Security & privacy invariant:
 * - Only whitelisted operational metadata fields are extracted from backend responses.
 * - Raw prompts, student study text, auth headers, and API keys are never retained or displayed.
 */

export const ADMIN_AI_LOGS_PAGE_SIZE = 10;

export const AI_LOG_DATE_RANGES = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

export const AI_LOG_STATUSES = ['Succeeded', 'Timed Out', 'Failed', 'Rate Limited'];

export const AI_FAILURE_CATEGORIES = [
  { value: 'None', label: 'None (Success)' },
  { value: 'Upstream Timeout', label: 'Upstream Timeout' },
  { value: 'Provider 503', label: 'Provider 503' },
  { value: 'Quota Exceeded', label: 'Quota Exceeded' },
  { value: 'Schema Validation', label: 'Schema Validation' },
];

const API_KEY_OR_SECRET_REGEX =
  /\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]+|Bearer\s+[A-Za-z0-9._-]+)\b/gi;
const HEADER_SECRET_REGEX =
  /\b(?:authorization|x-api-key|api[_-]?key|access[_-]?token|cookie)\s*[:=]\s*[^\s,;]+/gi;
const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PROMPT_LEAK_REGEX =
  /\b(?:prompt|user_prompt|system_prompt|user_message|raw_input)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\n]+)/gi;

/**
 * Defensively strips API keys, auth headers, student emails, and prompt payloads
 * from operational diagnostic summaries before rendering in the admin UI.
 */
export function sanitizeAILogText(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(PROMPT_LEAK_REGEX, '[redacted-prompt]')
    .replace(HEADER_SECRET_REGEX, '[redacted-credential]')
    .replace(API_KEY_OR_SECRET_REGEX, '[redacted-key]')
    .replace(EMAIL_REGEX, '[redacted-email]')
    .trim();
}

function formatUtcLogTimestamp(isoStr) {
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

export function normalizeAIRequestStatus(rawStatus) {
  const val = String(rawStatus ?? '')
    .trim()
    .toLowerCase();
  if (['succeeded', 'success', 'ok', 'completed', '200'].includes(val)) return 'Succeeded';
  if (['timed out', 'timed_out', 'timeout', '504'].includes(val)) return 'Timed Out';
  if (['rate limited', 'rate_limited', 'quota_exceeded', '429'].includes(val)) {
    return 'Rate Limited';
  }
  return 'Failed';
}

export function normalizeFailureCategory(rawCategory, status) {
  const val = String(rawCategory ?? '').trim();
  if (!val || val.toLowerCase() === 'none' || val.toLowerCase() === 'null') {
    return status === 'Succeeded' ? 'None' : 'Unclassified Error';
  }
  const lower = val.toLowerCase();
  if (lower.includes('timeout') || lower === '504') return 'Upstream Timeout';
  if (lower.includes('503') || lower.includes('unavailable')) return 'Provider 503';
  if (lower.includes('quota') || lower.includes('rate_limit') || lower === '429') {
    return 'Quota Exceeded';
  }
  if (lower.includes('schema') || lower.includes('validation')) return 'Schema Validation';
  return sanitizeAILogText(val);
}

export function formatLatencyMs(rawMs) {
  if (rawMs === null || rawMs === undefined || !Number.isFinite(Number(rawMs))) {
    return '—';
  }
  const rounded = Math.max(0, Math.round(Number(rawMs)));
  return `${rounded.toLocaleString('en-US')} ms`;
}

export function formatTokensPair(inputTokens, outputTokens, rawTokensLabel) {
  if (
    inputTokens !== undefined &&
    inputTokens !== null &&
    outputTokens !== undefined &&
    outputTokens !== null &&
    Number.isFinite(Number(inputTokens)) &&
    Number.isFinite(Number(outputTokens))
  ) {
    return `${Math.max(0, Math.round(Number(inputTokens))).toLocaleString('en-US')} / ${Math.max(
      0,
      Math.round(Number(outputTokens))
    ).toLocaleString('en-US')}`;
  }
  if (rawTokensLabel) return sanitizeAILogText(rawTokensLabel);
  return 'Unavailable';
}

/**
 * Strictly whitelisted AI log record normalizer.
 * Intentionally excludes prompts, completion bodies, raw request payloads, and headers.
 */
export function normalizeAILogRecord(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const requestId = String(
    raw.request_id ?? raw.requestId ?? raw.req_id ?? raw.req ?? raw.id ?? ''
  ).trim();
  if (!requestId) return null;

  const status = normalizeAIRequestStatus(raw.status ?? raw.request_status ?? raw.outcome);
  const failureCategory = normalizeFailureCategory(
    raw.failure_category ?? raw.failureCategory ?? raw.error_category ?? raw.category,
    status
  );
  const httpStatus = raw.http_status ?? raw.httpStatus ?? null;
  const provider = sanitizeAILogText(raw.provider ?? raw.vendor ?? 'Unknown');
  const model = sanitizeAILogText(raw.model ?? raw.model_id ?? raw.modelId ?? 'Unknown');
  const endpoint = sanitizeAILogText(raw.endpoint ?? raw.route ?? '');

  const summary = sanitizeAILogText(
    raw.diagnostic_summary ??
      raw.diagnosticSummary ??
      raw.sanitized_summary ??
      raw.summary ??
      raw.error_message ??
      ''
  );

  return {
    id: String(raw.id ?? requestId ?? `ai-log-${idx}`),
    requestId,
    timestampUtc: formatUtcLogTimestamp(raw.created_at ?? raw.createdAt ?? raw.timestamp ?? raw.time),
    provider,
    model,
    endpoint: endpoint || null,
    status,
    failureCategory,
    httpStatus: httpStatus ? String(httpStatus) : null,
    latencyLabel: formatLatencyMs(raw.latency_ms ?? raw.latencyMs ?? raw.duration_ms),
    tokensLabel: formatTokensPair(
      raw.input_tokens ?? raw.inputTokens ?? raw.prompt_tokens,
      raw.output_tokens ?? raw.outputTokens ?? raw.completion_tokens,
      raw.tokens_label ?? raw.tokensLabel
    ),
    diagnosticSummary: summary,
  };
}

export function normalizeProviderServiceStatus(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const name = sanitizeAILogText(raw.provider ?? raw.name ?? raw.service ?? '');
  if (!name) return null;

  const rawState = String(raw.status ?? raw.state ?? 'operational')
    .trim()
    .toLowerCase();
  let status = 'Operational';
  if (['degraded', 'slow', 'warning', 'partial'].includes(rawState)) status = 'Degraded';
  else if (['outage', 'down', 'error', 'unavailable', 'critical'].includes(rawState)) {
    status = 'Outage';
  }

  return {
    id: String(raw.id ?? `prov-${idx}`),
    name,
    status,
    latencyLabel:
      raw.p95_latency_ms !== undefined || raw.latency_ms !== undefined
        ? formatLatencyMs(raw.p95_latency_ms ?? raw.latency_ms)
        : null,
  };
}

export function normalizeAIUsageSummary(rawSummary) {
  if (!rawSummary || typeof rawSummary !== 'object') {
    return {
      totalRequests: null,
      successRateLabel: '—',
      p95LatencyLabel: '—',
      failureEvents: null,
    };
  }

  const totalRequests =
    rawSummary.total_requests ?? rawSummary.totalRequests ?? rawSummary.requests_count ?? null;
  const successRate =
    rawSummary.success_rate ?? rawSummary.successRate ?? rawSummary.completion_rate ?? null;
  const p95LatencyMs =
    rawSummary.p95_latency_ms ?? rawSummary.p95LatencyMs ?? rawSummary.avg_latency_ms ?? null;
  const failureEvents =
    rawSummary.failure_events ?? rawSummary.failureEvents ?? rawSummary.error_count ?? null;

  return {
    totalRequests:
      totalRequests !== null && Number.isFinite(Number(totalRequests))
        ? Number(totalRequests)
        : null,
    successRateLabel:
      successRate !== null && Number.isFinite(Number(successRate))
        ? `${Number(successRate).toFixed(1)}%`
        : '—',
    p95LatencyLabel: formatLatencyMs(p95LatencyMs),
    failureEvents:
      failureEvents !== null && Number.isFinite(Number(failureEvents))
        ? Number(failureEvents)
        : null,
  };
}

/**
 * Normalizes GET /api/v1/admin/ai-logs response (summary + provider status + paginated logs).
 */
export function normalizeAIUsageLogsResponse(
  rawPayload,
  { fallbackPage = 1, fallbackPageSize = ADMIN_AI_LOGS_PAGE_SIZE } = {}
) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawLogs = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.logs)
        ? root.logs
        : Array.isArray(root.items)
          ? root.items
          : Array.isArray(root.requests)
            ? root.requests
            : null;

  if (!rawLogs) return null;

  const logs = rawLogs.map(normalizeAILogRecord).filter(Boolean);
  const summary = normalizeAIUsageSummary(root.summary ?? root.telemetry ?? root.metrics);
  const rawProviders =
    (Array.isArray(root.providers) && root.providers) ||
    (Array.isArray(root.service_status) && root.service_status) ||
    (Array.isArray(root.provider_status) && root.provider_status) ||
    [];
  const providers = rawProviders.map(normalizeProviderServiceStatus).filter(Boolean);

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
    ? Math.max(0, Number(meta?.totalItems ?? meta?.total_items ?? meta?.total ?? logs.length) || 0)
    : logs.length;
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
    providers,
    logs,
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
 * Client-side fallback search, filtering, and pagination when server returns an unpaginated list.
 */
export function applyClientAILogsFilterAndPagination(
  logs = [],
  {
    search = '',
    status = 'all',
    category = 'all',
    page = 1,
    pageSize = ADMIN_AI_LOGS_PAGE_SIZE,
  } = {}
) {
  const q = String(search ?? '')
    .trim()
    .toLowerCase();

  const filtered = logs.filter((item) => {
    const matchQ =
      !q ||
      item.requestId.toLowerCase().includes(q) ||
      item.model.toLowerCase().includes(q) ||
      item.provider.toLowerCase().includes(q);
    const matchStatus = status === 'all' || item.status === status;
    const matchCategory = category === 'all' || item.failureCategory === category;
    return matchQ && matchStatus && matchCategory;
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const startIdx = (safePage - 1) * pageSize;

  return {
    logs: filtered.slice(startIdx, startIdx + pageSize),
    pagination: {
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}
