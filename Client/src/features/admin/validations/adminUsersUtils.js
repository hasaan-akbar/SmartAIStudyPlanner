import { formatBillingDate } from '../../billing/validations/subscriptionUtils.js';

/**
 * Pure Admin User Management normalization, security field-whitelisting,
 * status presentation, filtering, pagination, and audit-reason validation (Screen 56).
 *
 * Security: Strictly whitelists only non-sensitive administrative directory fields;
 * passwords, password hashes, MFA secrets, auth tokens, and payment secrets are never extracted.
 */

export const ADMIN_USERS_PAGE_SIZE = 10;
export const MAX_AUDIT_REASON_LENGTH = 300;
export const MIN_SUSPEND_REASON_LENGTH = 5;

export const ADMIN_ACCOUNT_STATUS_FILTERS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'PENDING', label: 'Pending' },
];

export const ADMIN_SUBSCRIPTION_FILTERS = [
  { value: 'all', label: 'All Subscriptions' },
  { value: 'FREE', label: 'Free' },
  { value: 'PREMIUM', label: 'Premium' },
  { value: 'PAST_DUE', label: 'Past Due' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function normalizeAdminAccountStatus(rawStatus) {
  const val = String(rawStatus ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (['SUSPENDED', 'DISABLED', 'LOCKED', 'BANNED'].includes(val)) return 'SUSPENDED';
  if (['PENDING', 'UNVERIFIED', 'INVITED'].includes(val)) return 'PENDING';
  return 'ACTIVE';
}

export function normalizeAdminSubscriptionLabel(rawSub) {
  const val = String(rawSub ?? 'FREE')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (['PREMIUM', 'ACTIVE', 'PRO', 'PAID'].includes(val)) return 'PREMIUM';
  if (val === 'PAST_DUE') return 'PAST_DUE';
  if (val === 'CANCELLED' || val === 'CANCELED') return 'CANCELLED';
  return 'FREE';
}

export function getAccountStatusBadge(status) {
  switch (status) {
    case 'SUSPENDED':
      return { label: 'Suspended', badgeClass: 'bg-soft-red text-on-soft-red' };
    case 'PENDING':
      return { label: 'Pending', badgeClass: 'bg-soft-amber text-on-soft-amber' };
    default:
      return { label: 'Active', badgeClass: 'bg-soft-green text-on-soft-green' };
  }
}

export function getSubscriptionStateBadge(subState) {
  switch (subState) {
    case 'PREMIUM':
      return { label: 'Premium', badgeClass: 'bg-soft-teal text-primary-navy' };
    case 'PAST_DUE':
      return { label: 'Past Due', badgeClass: 'bg-soft-red text-on-soft-red' };
    case 'CANCELLED':
      return { label: 'Cancelled', badgeClass: 'bg-soft-amber text-on-soft-amber' };
    default:
      return { label: 'Free', badgeClass: 'bg-surface-subtle text-primary-navy' };
  }
}

/**
 * Strictly whitelists safe directory fields for a single user record.
 * Never copies or passes through credentials, tokens, MFA secrets, or raw objects.
 */
export function normalizeAdminUserRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const id = String(raw.id ?? raw.user_id ?? raw.userId ?? '').trim();
  const email = String(raw.email ?? '').trim();
  if (!id && !email) return null;

  const name =
    String(
      raw.full_name ??
        raw.fullName ??
        raw.name ??
        [raw.first_name ?? raw.firstName, raw.last_name ?? raw.lastName]
          .filter(Boolean)
          .join(' ')
    ).trim() || 'Unnamed User';

  const registeredAt =
    raw.registered_at ?? raw.registeredAt ?? raw.created_at ?? raw.createdAt ?? null;
  const accountStatus = normalizeAdminAccountStatus(
    raw.account_status ?? raw.accountStatus ?? raw.status
  );
  const subscriptionState = normalizeAdminSubscriptionLabel(
    raw.subscription_status ??
      raw.subscriptionStatus ??
      raw.subscription_tier ??
      raw.subscriptionTier ??
      raw.subscription ??
      raw.plan_tier ??
      raw.planTier
  );
  const role = String(raw.role ?? 'STUDENT')
    .trim()
    .toUpperCase();

  return {
    id: id || email,
    name,
    email: email || '—',
    role,
    registeredAt,
    registeredLabel: formatBillingDate(registeredAt, '—'),
    accountStatus,
    subscriptionState,
  };
}

/**
 * Normalizes GET /api/v1/admin/users responses across server-paginated and simple array envelopes.
 */
export function normalizeAdminUsersResponse(
  rawPayload,
  { requestedPage = 1, requestedPageSize = ADMIN_USERS_PAGE_SIZE } = {}
) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawList = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.users)
        ? root.users
        : Array.isArray(root.accounts)
          ? root.accounts
          : Array.isArray(root.items)
            ? root.items
            : [];

  const users = rawList.map(normalizeAdminUserRecord).filter(Boolean);

  const meta =
    (rawPayload?.pagination && typeof rawPayload.pagination === 'object'
      ? rawPayload.pagination
      : null) ||
    (rawPayload?.meta && typeof rawPayload.meta === 'object' ? rawPayload.meta : null) ||
    (root.pagination && typeof root.pagination === 'object' ? root.pagination : null) ||
    (root.meta && typeof root.meta === 'object' ? root.meta : null) ||
    null;

  const rawTotal =
    meta?.total_items ??
    meta?.totalItems ??
    meta?.total ??
    root.total_items ??
    root.totalItems ??
    root.total ??
    null;
  const rawPage = meta?.page ?? meta?.current_page ?? meta?.currentPage ?? root.page ?? null;
  const rawPageSize =
    meta?.page_size ??
    meta?.pageSize ??
    meta?.limit ??
    meta?.per_page ??
    meta?.perPage ??
    root.page_size ??
    root.pageSize ??
    root.limit ??
    null;
  const rawTotalPages =
    meta?.total_pages ?? meta?.totalPages ?? root.total_pages ?? root.totalPages ?? null;

  const isServerPaginated =
    rawTotal !== null || rawTotalPages !== null || rawPage !== null || rawPageSize !== null;

  const pageSize = Math.max(1, Number(rawPageSize) || requestedPageSize || ADMIN_USERS_PAGE_SIZE);
  const totalItems =
    rawTotal !== null && Number.isFinite(Number(rawTotal))
      ? Math.max(0, Number(rawTotal))
      : users.length;
  const totalPages =
    rawTotalPages !== null && Number.isFinite(Number(rawTotalPages))
      ? Math.max(1, Number(rawTotalPages))
      : Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number(rawPage) || requestedPage || 1));

  return {
    users,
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
 * Validates the administrative audit reason before submitting suspend/reactivate operations.
 */
export function validateAdminActionReason({ actionType, reason = '' }) {
  const trimmed = String(reason ?? '').trim();
  const isSuspend = actionType === 'suspend';

  if (isSuspend && trimmed.length < MIN_SUSPEND_REASON_LENGTH) {
    return {
      isValid: false,
      error: `Provide an audit reason of at least ${MIN_SUSPEND_REASON_LENGTH} characters before suspending an account.`,
      reason: trimmed,
    };
  }

  if (trimmed.length > MAX_AUDIT_REASON_LENGTH) {
    return {
      isValid: false,
      error: `Audit reason must be ${MAX_AUDIT_REASON_LENGTH} characters or fewer.`,
      reason: trimmed,
    };
  }

  return {
    isValid: true,
    error: '',
    reason: trimmed,
  };
}

/**
 * Client-side filter & pagination fallback when backend returns an unpaginated list.
 */
export function applyClientUsersFilterAndPagination(
  users,
  {
    searchQuery = '',
    statusFilter = 'all',
    subscriptionFilter = 'all',
    page = 1,
    pageSize = ADMIN_USERS_PAGE_SIZE,
  } = {}
) {
  const list = Array.isArray(users) ? users : [];
  const q = String(searchQuery ?? '')
    .trim()
    .toLowerCase();

  const filtered = list.filter((u) => {
    const matchesSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || u.accountStatus === statusFilter;
    const matchesSub = subscriptionFilter === 'all' || u.subscriptionState === subscriptionFilter;
    return matchesSearch && matchesStatus && matchesSub;
  });

  const safeSize = Math.max(1, Number(pageSize) || ADMIN_USERS_PAGE_SIZE);
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const start = (safePage - 1) * safeSize;

  return {
    items: filtered.slice(start, start + safeSize),
    pagination: {
      page: safePage,
      pageSize: safeSize,
      totalItems,
      totalPages,
    },
  };
}
