/**
 * Pure normalization, defensive secret redaction, filtering, and pagination utilities
 * for Screen 62 — Admin Audit Log (`/admin/audit-log`).
 *
 * Integrity invariant: Audit records returned by the backend are strictly read-only
 * (`Object.freeze`) and no client-side mutation, edit, or deletion operations exist.
 */

export const ADMIN_AUDIT_PAGE_SIZE = 10;

export const DEFAULT_AUDIT_TARGET_TYPES = [
  'User Account',
  'Feature Entitlement',
  'Subscription Plan',
  'Support Request',
  'Security Policy',
];

const SECRET_PATTERN =
  /\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{20,}|whsec_[A-Za-z0-9]+|Bearer\s+[A-Za-z0-9._-]+)\b/gi;
const CREDENTIAL_ASSIGNMENT_PATTERN =
  /\b(?:password|secret|api[_-]?key|access[_-]?token|authorization)\s*[:=]\s*[^\s,;]+/gi;

/**
 * Defensively strips any accidentally serialized secrets or credentials from audit metadata strings.
 */
export function sanitizeAuditText(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(CREDENTIAL_ASSIGNMENT_PATTERN, '[redacted-secret]')
    .replace(SECRET_PATTERN, '[redacted-secret]')
    .trim();
}

function formatUtcTableTimestamp(isoStr) {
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

function formatUtcFullTimestamp(isoStr) {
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
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}:${ss}`;
}

export function normalizeAuditTargetType(rawType) {
  const val = String(rawType ?? '').trim();
  if (!val) return 'System';
  const lower = val.toLowerCase();
  if (lower === 'user' || lower === 'user_account' || lower === 'user account') {
    return 'User Account';
  }
  if (lower === 'entitlement' || lower === 'feature_entitlement' || lower === 'feature entitlement') {
    return 'Feature Entitlement';
  }
  if (lower === 'plan' || lower === 'subscription_plan' || lower === 'subscription plan') {
    return 'Subscription Plan';
  }
  if (lower === 'support' || lower === 'support_request' || lower === 'support request') {
    return 'Support Request';
  }
  if (lower === 'security' || lower === 'security_policy' || lower === 'security policy') {
    return 'Security Policy';
  }
  return sanitizeAuditText(val);
}

/**
 * Normalizes a single immutable audit record from backend JSON.
 * Returns a frozen object to enforce read-only integrity in client memory.
 */
export function normalizeAuditRecord(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const id = String(raw.audit_id ?? raw.auditId ?? raw.id ?? '').trim();
  const action = sanitizeAuditText(raw.action ?? raw.action_performed ?? raw.actionPerformed ?? '');
  if (!id && !action) return null;

  const actorName = sanitizeAuditText(
    raw.actor_name ?? raw.actorName ?? raw.administrator ?? raw.actor ?? 'Administrator'
  );
  const actorId = sanitizeAuditText(raw.actor_id ?? raw.actorId ?? raw.admin_id ?? '—');
  const targetType = normalizeAuditTargetType(raw.target_type ?? raw.targetType);
  const targetRef = sanitizeAuditText(raw.target_ref ?? raw.targetRef ?? raw.target_id ?? '—');
  const reason = sanitizeAuditText(raw.reason ?? raw.audit_note ?? raw.auditNote ?? '—');

  const rawIso = raw.created_at ?? raw.createdAt ?? raw.timestamp ?? raw.occurred_at ?? null;
  const detailText = sanitizeAuditText(
    raw.detail ??
      raw.state_transition ??
      raw.stateTransition ??
      raw.metadata_summary ??
      raw.metadataSummary ??
      ''
  );
  const integrityHash = sanitizeAuditText(
    raw.integrity_hash ?? raw.integrityHash ?? raw.record_hash ?? ''
  );
  const verificationSummary = sanitizeAuditText(
    raw.verification ?? raw.session_verification ?? raw.sessionVerification ?? ''
  );

  return Object.freeze({
    id: id || `aud-${idx}`,
    timestampUtc: formatUtcTableTimestamp(rawIso),
    fullTimestampUtc: formatUtcFullTimestamp(rawIso),
    actorName,
    actorId,
    action: action || 'Administrative Action',
    targetType,
    targetRef,
    reason,
    detail: detailText || (reason !== '—' ? `Reason: ${reason}` : ''),
    integrityHash: integrityHash || null,
    verificationSummary: verificationSummary || null,
  });
}

/**
 * Normalizes GET /api/v1/admin/audit-logs response (paginated or unpaginated array envelope).
 */
export function normalizeAuditLogsResponse(
  rawPayload,
  { fallbackPage = 1, fallbackPageSize = ADMIN_AUDIT_PAGE_SIZE } = {}
) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawRecords = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.records)
        ? root.records
        : Array.isArray(root.logs)
          ? root.logs
          : Array.isArray(root.items)
            ? root.items
            : null;

  if (!rawRecords) return null;

  const records = rawRecords.map(normalizeAuditRecord).filter(Boolean);

  const serverActors = Array.isArray(root.actors)
    ? root.actors.map((a) => sanitizeAuditText(typeof a === 'string' ? a : a?.name)).filter(Boolean)
    : [];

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
    ? Math.max(
        0,
        Number(meta?.totalItems ?? meta?.total_items ?? meta?.total ?? records.length) || 0
      )
    : records.length;
  const totalPages = Math.max(
    1,
    Number(meta?.totalPages ?? meta?.total_pages ?? Math.ceil(totalItems / pageSize)) || 1
  );
  const page = Math.min(
    totalPages,
    Math.max(1, Number(meta?.page ?? meta?.currentPage ?? fallbackPage) || 1)
  );

  return {
    records,
    serverActors,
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
 * Client-side fallback search, targetType/actor filtering, and pagination.
 */
export function applyClientAuditFilterAndPagination(
  records = [],
  {
    search = '',
    targetType = 'all',
    actor = 'all',
    page = 1,
    pageSize = ADMIN_AUDIT_PAGE_SIZE,
  } = {}
) {
  const q = String(search ?? '')
    .trim()
    .toLowerCase();

  const filtered = records.filter((rec) => {
    const matchQ =
      !q ||
      rec.id.toLowerCase().includes(q) ||
      rec.actorName.toLowerCase().includes(q) ||
      rec.actorId.toLowerCase().includes(q) ||
      rec.targetRef.toLowerCase().includes(q) ||
      rec.reason.toLowerCase().includes(q) ||
      rec.action.toLowerCase().includes(q);
    const matchTarget = targetType === 'all' || rec.targetType === targetType;
    const matchActor = actor === 'all' || rec.actorName === actor;
    return matchQ && matchTarget && matchActor;
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const startIdx = (safePage - 1) * pageSize;

  return {
    records: filtered.slice(startIdx, startIdx + pageSize),
    pagination: {
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}
