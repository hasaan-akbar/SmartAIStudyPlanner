import { validateOAuthRedirectUrl } from '../../profile/validations/connectedServicesUtils.js';
import { formatBillingDate } from './subscriptionUtils.js';

/**
 * Pure Billing History normalization, security sanitization, ownership isolation,
 * filtering, and pagination helpers (Screen 46).
 */

export const BILLING_HISTORY_PAGE_SIZE = 5;

export const BILLING_TRANSACTION_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PAID', label: 'Paid' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'FAILED', label: 'Failed' },
];

const LONG_DIGIT_RUN_PATTERN = /\b(?:\d[ -]*?){12,19}\b/g;
const LAST4_PATTERN = /^\d{4}$/;

export function normalizeTransactionStatus(rawStatus) {
  const val = String(rawStatus ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (['PAID', 'SUCCEEDED', 'SUCCESS', 'VERIFIED', 'COMPLETED'].includes(val)) {
    return 'PAID';
  }
  if (['PENDING', 'PROCESSING', 'UNPAID', 'OPEN', 'REQUIRES_ACTION', 'VERIFYING'].includes(val)) {
    return 'PENDING';
  }
  if (['FAILED', 'DECLINED', 'EXPIRED', 'ERROR', 'PAST_DUE'].includes(val)) {
    return 'FAILED';
  }
  if (['REFUNDED', 'PARTIALLY_REFUNDED'].includes(val)) {
    return 'REFUNDED';
  }
  if (['VOID', 'CANCELLED', 'CANCELED'].includes(val)) {
    return 'VOID';
  }
  return 'PENDING';
}

export function getTransactionStatusPresentation(status) {
  switch (status) {
    case 'PAID':
      return {
        label: 'Paid',
        badgeClass: 'bg-soft-green text-on-soft-green',
      };
    case 'PENDING':
      return {
        label: 'Pending',
        badgeClass: 'bg-soft-amber text-on-soft-amber',
      };
    case 'FAILED':
      return {
        label: 'Failed',
        badgeClass: 'bg-soft-red text-on-soft-red',
      };
    case 'REFUNDED':
      return {
        label: 'Refunded',
        badgeClass: 'bg-surface-subtle text-primary-navy',
      };
    case 'VOID':
      return {
        label: 'Void',
        badgeClass: 'bg-surface-subtle text-text-secondary',
      };
    default:
      return {
        label: 'Pending',
        badgeClass: 'bg-soft-amber text-on-soft-amber',
      };
  }
}

function stripSensitiveDigits(value) {
  return String(value ?? '')
    .replace(LONG_DIGIT_RUN_PATTERN, '••••')
    .trim();
}

/**
 * Extracts only non-sensitive payment provider & masked method metadata.
 * Raw card numbers, CVVs, or secret fields are never read or rendered.
 */
export function sanitizePaymentProviderDetails(raw) {
  const rawProvider = stripSensitiveDigits(
    raw?.payment_provider ??
      raw?.paymentProvider ??
      raw?.provider_name ??
      raw?.providerName ??
      raw?.provider ??
      raw?.gateway ??
      ''
  );

  const rawBrand = stripSensitiveDigits(
    raw?.card_brand ??
      raw?.cardBrand ??
      raw?.payment_method_brand ??
      raw?.paymentMethodBrand ??
      raw?.payment_method?.brand ??
      ''
  );

  const rawLast4Candidate = String(
    raw?.card_last4 ??
      raw?.cardLast4 ??
      raw?.last4 ??
      raw?.payment_method?.last4 ??
      ''
  ).trim();
  const safeLast4 = LAST4_PATTERN.test(rawLast4Candidate) ? rawLast4Candidate : '';

  const providerLabel = rawProvider || 'Hosted Provider';

  let methodDetail = null;
  if (rawBrand && safeLast4) {
    methodDetail = `${rawBrand} •••• ${safeLast4}`;
  } else if (safeLast4) {
    methodDetail = `Card •••• ${safeLast4}`;
  } else if (rawBrand && rawBrand.toLowerCase() !== providerLabel.toLowerCase()) {
    methodDetail = rawBrand;
  }

  return {
    providerLabel,
    methodDetail,
  };
}

export function formatTransactionAmount(amountCents, amountMajor, currency = 'USD') {
  const normalizedCurrency = String(currency || 'USD')
    .trim()
    .toUpperCase();

  let majorValue = null;
  if (typeof amountCents === 'number' && Number.isFinite(amountCents)) {
    majorValue = amountCents / 100;
  } else if (
    typeof amountCents === 'string' &&
    amountCents.trim() !== '' &&
    Number.isFinite(Number(amountCents))
  ) {
    majorValue = Number(amountCents) / 100;
  } else if (typeof amountMajor === 'number' && Number.isFinite(amountMajor)) {
    majorValue = amountMajor;
  } else if (
    typeof amountMajor === 'string' &&
    amountMajor.trim() !== '' &&
    Number.isFinite(Number(amountMajor))
  ) {
    majorValue = Number(amountMajor);
  }

  if (majorValue === null) {
    return '—';
  }

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: normalizedCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(majorValue);
  } catch {
    return `${normalizedCurrency} ${majorValue.toFixed(2)}`;
  }
}

export function normalizeBillingTransaction(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const id = String(
    raw.id ?? raw.transaction_id ?? raw.transactionId ?? raw.invoice_id ?? raw.invoiceId ?? ''
  ).trim();

  const invoiceNumber =
    stripSensitiveDigits(
      raw.invoice_number ??
        raw.invoiceNumber ??
        raw.reference_code ??
        raw.referenceCode ??
        raw.invoice ??
        id
    ) || '—';

  if (!id && invoiceNumber === '—') return null;

  const userIdCandidate =
    raw.user_id ?? raw.userId ?? raw.owner_id ?? raw.ownerId ?? raw.account_id ?? raw.accountId;
  const userId =
    userIdCandidate !== undefined && userIdCandidate !== null && String(userIdCandidate).trim()
      ? String(userIdCandidate).trim()
      : null;

  const billingDate =
    raw.billing_date ??
    raw.billingDate ??
    raw.paid_at ??
    raw.paidAt ??
    raw.created_at ??
    raw.createdAt ??
    raw.date ??
    null;

  const currency =
    String(raw.currency ?? 'USD')
      .trim()
      .toUpperCase() || 'USD';

  const amountCents =
    raw.amount_cents !== undefined && raw.amount_cents !== null
      ? Number(raw.amount_cents)
      : raw.amountCents !== undefined && raw.amountCents !== null
        ? Number(raw.amountCents)
        : null;

  const status = normalizeTransactionStatus(raw.status ?? raw.payment_status ?? raw.paymentStatus);
  const { providerLabel, methodDetail } = sanitizePaymentProviderDetails(raw);

  const rawReceiptUrl =
    raw.receipt_url ??
    raw.receiptUrl ??
    raw.invoice_url ??
    raw.invoiceUrl ??
    raw.hosted_invoice_url ??
    raw.hostedInvoiceUrl ??
    raw.invoice_pdf ??
    raw.invoicePdf ??
    '';
  const receiptUrl = validateOAuthRedirectUrl(rawReceiptUrl);

  const explicitReceiptFlag =
    typeof raw.receipt_available === 'boolean'
      ? raw.receipt_available
      : typeof raw.receiptAvailable === 'boolean'
        ? raw.receiptAvailable
        : typeof raw.has_receipt === 'boolean'
          ? raw.has_receipt
          : typeof raw.hasReceipt === 'boolean'
            ? raw.hasReceipt
            : null;

  const receiptAvailable =
    Boolean(receiptUrl) ||
    (explicitReceiptFlag !== null
      ? explicitReceiptFlag
      : status === 'PAID' || status === 'REFUNDED');

  return {
    id: id || invoiceNumber,
    invoiceNumber,
    userId,
    billingDate,
    billingDateLabel: formatBillingDate(billingDate, '—'),
    amountCents: Number.isFinite(amountCents) ? amountCents : null,
    amountFormatted: formatTransactionAmount(amountCents, raw.amount, currency),
    currency,
    providerLabel,
    methodDetail,
    planName: stripSensitiveDigits(raw.plan_name ?? raw.planName ?? raw.description ?? ''),
    status,
    receiptUrl,
    receiptAvailable,
  };
}

/**
 * Normalizes GET /api/v1/billing/transactions responses across both server-paginated
 * and simple array envelopes.
 */
export function normalizeBillingHistoryResponse(
  rawPayload,
  { requestedPage = 1, requestedPageSize = BILLING_HISTORY_PAGE_SIZE } = {}
) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawItems = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.transactions)
        ? root.transactions
        : Array.isArray(root.invoices)
          ? root.invoices
          : Array.isArray(root.items)
            ? root.items
            : Array.isArray(root.records)
              ? root.records
              : [];

  const transactions = rawItems.map(normalizeBillingTransaction).filter(Boolean);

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
  const rawTotalPages = meta?.total_pages ?? meta?.totalPages ?? root.total_pages ?? root.totalPages ?? null;

  const hasServerPaginationMeta =
    rawTotal !== null || rawTotalPages !== null || rawPage !== null || rawPageSize !== null;

  const pageSize = Math.max(1, Number(rawPageSize) || requestedPageSize || BILLING_HISTORY_PAGE_SIZE);
  const totalItems =
    rawTotal !== null && Number.isFinite(Number(rawTotal))
      ? Math.max(0, Number(rawTotal))
      : transactions.length;
  const totalPages =
    rawTotalPages !== null && Number.isFinite(Number(rawTotalPages))
      ? Math.max(1, Number(rawTotalPages))
      : Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(
    totalPages,
    Math.max(1, Number(rawPage) || requestedPage || 1)
  );

  return {
    transactions,
    isServerPaginated: hasServerPaginationMeta,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Defensive client-side ownership guard complementing backend authorization.
 * Discards any transaction whose explicit userId does not belong to the authenticated user.
 */
export function filterOwnedTransactions(transactions, currentUserId) {
  const list = Array.isArray(transactions) ? transactions : [];
  const normalizedOwner =
    currentUserId !== undefined && currentUserId !== null && String(currentUserId).trim()
      ? String(currentUserId).trim()
      : null;

  if (!normalizedOwner) {
    return {
      ownedTransactions: list,
      excludedCrossUserCount: 0,
    };
  }

  let excludedCrossUserCount = 0;
  const ownedTransactions = list.filter((tx) => {
    if (!tx?.userId) return true;
    const isOwned = String(tx.userId).trim() === normalizedOwner;
    if (!isOwned) {
      excludedCrossUserCount += 1;
    }
    return isOwned;
  });

  return {
    ownedTransactions,
    excludedCrossUserCount,
  };
}

/**
 * Client-side filter + pagination fallback when backend returns a full array without pagination meta.
 */
export function applyClientFilterAndPagination(
  transactions,
  { statusFilter = 'ALL', page = 1, pageSize = BILLING_HISTORY_PAGE_SIZE } = {}
) {
  const list = Array.isArray(transactions) ? transactions : [];
  const filtered =
    statusFilter === 'ALL' ? list : list.filter((tx) => tx.status === statusFilter);
  const safePageSize = Math.max(1, Number(pageSize) || BILLING_HISTORY_PAGE_SIZE);
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const startIndex = (safePage - 1) * safePageSize;
  const items = filtered.slice(startIndex, startIndex + safePageSize);

  return {
    items,
    pagination: {
      page: safePage,
      pageSize: safePageSize,
      totalItems,
      totalPages,
    },
  };
}

/**
 * Builds compact pagination page tokens (`number | 'ellipsis-left' | 'ellipsis-right'`).
 */
export function buildVisiblePageNumbers(currentPage, totalPages) {
  const safeTotal = Math.max(1, Number(totalPages) || 1);
  const safeCurrent = Math.min(safeTotal, Math.max(1, Number(currentPage) || 1));

  if (safeTotal <= 5) {
    return Array.from({ length: safeTotal }, (_, idx) => idx + 1);
  }

  const pages = [1];
  const windowStart = Math.max(2, safeCurrent - 1);
  const windowEnd = Math.min(safeTotal - 1, safeCurrent + 1);

  if (windowStart > 2) {
    pages.push('ellipsis-left');
  }
  for (let p = windowStart; p <= windowEnd; p += 1) {
    pages.push(p);
  }
  if (windowEnd < safeTotal - 1) {
    pages.push('ellipsis-right');
  }
  pages.push(safeTotal);
  return pages;
}
