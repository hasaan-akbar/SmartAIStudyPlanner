import { SUPPORT_INQUIRY_CATEGORIES } from '../../dashboard/validations/supportValidation.js';

/**
 * Pure normalization, shared category mapping, filtering, pagination, and triage validation
 * for Screen 63 — Admin Support Requests (`/admin/support`).
 *
 * Connected directly to Screen 50's shared `SUPPORT_INQUIRY_CATEGORIES` so student submissions
 * (`POST /api/v1/support/requests`) and admin triage operate on the same underlying records.
 */

export const ADMIN_SUPPORT_PAGE_SIZE = 10;
export const SUPPORT_TICKET_STATUSES = ['Open', 'In Progress', 'Resolved'];

const MIN_AUDIT_TRIAGE_NOTE_LENGTH = 5;
const MAX_TRIAGE_NOTE_LENGTH = 1000;

const CATEGORY_LABEL_BY_CODE = new Map(
  SUPPORT_INQUIRY_CATEGORIES.map((item) => [item.value.toLowerCase(), item.label])
);

const CATEGORY_CODE_ALIASES = {
  account: 'account',
  'account & login': 'account',
  'account & access': 'account',
  planner: 'planner',
  'study planner & ai suggestions': 'planner',
  'ai planner': 'planner',
  subjects: 'subjects',
  'subjects, tasks & exams': 'subjects',
  subscription: 'subscription',
  'subscriptions & billing': 'subscription',
  'billing & subscription': 'subscription',
  billing: 'subscription',
  technical: 'technical',
  'technical issue': 'technical',
  'bug report': 'technical',
  general: 'general',
  'general feedback': 'general',
};

export function normalizeSupportCategory(rawCategory) {
  const cleaned = String(rawCategory ?? '').trim();
  if (!cleaned) {
    return { code: 'general', label: CATEGORY_LABEL_BY_CODE.get('general') || 'General Feedback' };
  }
  const lower = cleaned.toLowerCase();
  const mappedCode = CATEGORY_CODE_ALIASES[lower];
  if (mappedCode) {
    return {
      code: mappedCode,
      label: CATEGORY_LABEL_BY_CODE.get(mappedCode) || cleaned,
    };
  }
  return { code: lower, label: cleaned };
}

export function normalizeSupportTicketStatus(rawStatus) {
  const val = String(rawStatus ?? '')
    .trim()
    .toLowerCase();
  if (['resolved', 'closed', 'completed'].includes(val)) return 'Resolved';
  if (['in progress', 'in_progress', 'in-progress', 'assigned', 'triaging'].includes(val)) {
    return 'In Progress';
  }
  return 'Open';
}

function formatSupportDateUtc(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function normalizeSupportTicketRecord(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const ticketId = String(
    raw.ticket_id ?? raw.ticketId ?? raw.reference_id ?? raw.referenceId ?? raw.id ?? ''
  ).trim();
  const subject = String(raw.subject ?? '').trim();
  if (!ticketId && !subject) return null;

  const category = normalizeSupportCategory(raw.category);
  const status = normalizeSupportTicketStatus(raw.status);
  const userId = String(raw.user_id ?? raw.userId ?? '').trim() || null;
  const email = String(raw.email ?? raw.user_email ?? raw.userEmail ?? '').trim();
  const fullName = String(raw.full_name ?? raw.fullName ?? raw.requester_name ?? '').trim();
  const message = String(raw.message ?? raw.body ?? raw.description ?? '').trim();
  const assignedTo = String(
    raw.assigned_to ?? raw.assignedTo ?? raw.assignee_name ?? raw.assignee ?? ''
  ).trim();
  const internalNote = String(
    raw.internal_note ?? raw.internalNote ?? raw.triage_note ?? raw.triageNote ?? ''
  ).trim();

  const rawNotes = Array.isArray(raw.notes)
    ? raw.notes
    : Array.isArray(raw.triage_notes)
      ? raw.triage_notes
      : [];

  const notes = rawNotes
    .filter((n) => n && typeof n === 'object')
    .map((n, nIdx) => ({
      id: String(n.id ?? `note-${nIdx}`),
      author: String(n.author ?? n.admin_name ?? n.administrator ?? 'Administrator').trim(),
      body: String(n.note ?? n.body ?? n.message ?? '').trim(),
      createdAtLabel: formatSupportDateUtc(n.created_at ?? n.createdAt ?? n.timestamp),
    }))
    .filter((n) => n.body);

  const userReferenceLabel = [userId, email].filter(Boolean).join(' · ') || fullName || 'Guest inquiry';

  return {
    id: String(raw.id ?? ticketId ?? `sup-${idx}`),
    ticketId: ticketId || String(raw.id ?? `SUP-${idx}`),
    userId,
    email,
    fullName,
    userReferenceLabel,
    shortUserRef: userId || email || fullName || 'Guest',
    categoryCode: category.code,
    categoryLabel: category.label,
    subject: subject || 'Support inquiry',
    message,
    status,
    assignedTo: assignedTo || null,
    internalNote,
    notes,
    submittedAtLabel: formatSupportDateUtc(raw.created_at ?? raw.createdAt ?? raw.submitted_at),
  };
}

export function normalizeSupportQueueSummary(rawSummary, fallbackTickets = []) {
  const toCount = (val) =>
    val !== undefined && val !== null && Number.isFinite(Number(val)) ? Number(val) : null;

  if (rawSummary && typeof rawSummary === 'object') {
    return {
      openCount: toCount(rawSummary.open ?? rawSummary.open_count ?? rawSummary.openCount),
      inProgressCount: toCount(
        rawSummary.in_progress ?? rawSummary.inProgress ?? rawSummary.in_progress_count
      ),
      resolved7dCount: toCount(
        rawSummary.resolved_7d ?? rawSummary.resolved7d ?? rawSummary.resolved ?? rawSummary.resolved_count
      ),
    };
  }

  return {
    openCount: fallbackTickets.filter((t) => t.status === 'Open').length,
    inProgressCount: fallbackTickets.filter((t) => t.status === 'In Progress').length,
    resolved7dCount: fallbackTickets.filter((t) => t.status === 'Resolved').length,
  };
}

/**
 * Normalizes GET /api/v1/admin/support/requests response (supports paginated or array envelopes).
 */
export function normalizeAdminSupportResponse(
  rawPayload,
  { fallbackPage = 1, fallbackPageSize = ADMIN_SUPPORT_PAGE_SIZE } = {}
) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawTickets = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.requests)
        ? root.requests
        : Array.isArray(root.tickets)
          ? root.tickets
          : Array.isArray(root.items)
            ? root.items
            : null;

  if (!rawTickets) return null;

  const tickets = rawTickets.map(normalizeSupportTicketRecord).filter(Boolean);
  const summary = normalizeSupportQueueSummary(root.summary ?? root.counts ?? root.stats, tickets);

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
        Number(meta?.totalItems ?? meta?.total_items ?? meta?.total ?? tickets.length) || 0
      )
    : tickets.length;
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
    tickets,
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
 * Client-side fallback filtering and pagination when server returns a full array.
 */
export function applyClientSupportFilterAndPagination(
  tickets = [],
  {
    search = '',
    status = 'all',
    category = 'all',
    page = 1,
    pageSize = ADMIN_SUPPORT_PAGE_SIZE,
  } = {}
) {
  const q = String(search ?? '')
    .trim()
    .toLowerCase();

  const filtered = tickets.filter((t) => {
    const matchQ =
      !q ||
      t.ticketId.toLowerCase().includes(q) ||
      t.userReferenceLabel.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q);
    const matchStatus = status === 'all' || t.status === status;
    const matchCategory =
      category === 'all' ||
      t.categoryCode === category ||
      t.categoryLabel.toLowerCase() === String(category).toLowerCase();
    return matchQ && matchStatus && matchCategory;
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const startIdx = (safePage - 1) * pageSize;

  return {
    tickets: filtered.slice(startIdx, startIdx + pageSize),
    pagination: {
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Validates administrative status update / resolution notes.
 * Sensitive status transitions (marking Resolved, or re-opening a Resolved ticket) require an
 * audit triage note documenting verification/resolution steps.
 */
export function validateSupportTriageUpdate({ currentStatus, nextStatus, triageNote }) {
  const note = String(triageNote ?? '').trim();

  if (!SUPPORT_TICKET_STATUSES.includes(nextStatus)) {
    return { isValid: false, error: 'Select a supported support ticket status.' };
  }

  if (note.length > MAX_TRIAGE_NOTE_LENGTH) {
    return {
      isValid: false,
      error: `Internal triage note must be ${MAX_TRIAGE_NOTE_LENGTH} characters or fewer.`,
    };
  }

  const requiresAuditNote =
    nextStatus === 'Resolved' || (currentStatus === 'Resolved' && nextStatus !== 'Resolved');

  if (requiresAuditNote && note.length < MIN_AUDIT_TRIAGE_NOTE_LENGTH) {
    return {
      isValid: false,
      error:
        nextStatus === 'Resolved'
          ? `Record brief verification or resolution steps (at least ${MIN_AUDIT_TRIAGE_NOTE_LENGTH} characters) before resolving this request.`
          : `Provide a brief audit note (at least ${MIN_AUDIT_TRIAGE_NOTE_LENGTH} characters) explaining why this resolved request is being reopened.`,
    };
  }

  return {
    isValid: true,
    error: null,
    payload: {
      status: nextStatus.toUpperCase().replace(/\s+/g, '_'),
      ...(note ? { triage_note: note } : {}),
    },
  };
}
