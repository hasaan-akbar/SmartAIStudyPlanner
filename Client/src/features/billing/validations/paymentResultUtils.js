/**
 * Pure Payment Result verification helpers (Screen 45).
 * Strictly enforces that URL query parameters (such as ?status=success) are NEVER treated as proof
 * of payment success; only validated transaction IDs verified by the backend determine the result.
 */

const VALID_TX_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{3,127}$/;

export function isValidTransactionIdentifier(value) {
  if (typeof value !== 'string') return false;
  return VALID_TX_ID_PATTERN.test(value.trim());
}

/**
 * Extracts a candidate transaction/session identifier from route params or query string.
 * Intentionally ignores any `status`, `paid`, or `success` query flags.
 */
export function extractTransactionId(routeParam, searchParams) {
  const candidates = [
    routeParam,
    searchParams?.get?.('session'),
    searchParams?.get?.('session_id'),
    searchParams?.get?.('transaction_id'),
    searchParams?.get?.('tx'),
    searchParams?.get?.('reference'),
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return '';
}

/**
 * Maps authoritative backend checkout verification data into a strict UI result state.
 * Returns: 'invalid' | 'success' | 'pending' | 'failed' | 'cancelled'
 */
export function resolveVerifiedPaymentResult({
  transactionId = '',
  checkoutSession = null,
}) {
  if (!isValidTransactionIdentifier(transactionId)) {
    return 'invalid';
  }

  if (!checkoutSession || typeof checkoutSession !== 'object') {
    return 'invalid';
  }

  if (checkoutSession.status === 'verified' && checkoutSession.serverVerified) {
    return 'success';
  }

  if (checkoutSession.status === 'pending' || checkoutSession.status === 'unpaid') {
    return 'pending';
  }

  if (checkoutSession.status === 'cancelled') {
    return 'cancelled';
  }

  if (checkoutSession.status === 'failed' || checkoutSession.status === 'expired') {
    return 'failed';
  }

  return 'pending';
}
