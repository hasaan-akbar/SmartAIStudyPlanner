import {
  BILLING_CYCLES,
  CENTRAL_PLAN_CATALOG,
  PLAN_CODES,
} from '../../../app/constants/plans.js';
import { validateOAuthRedirectUrl } from '../../profile/validations/connectedServicesUtils.js';

export const CHECKOUT_POLL_INTERVAL_MS = 5000;
export const CHECKOUT_MAX_POLL_ATTEMPTS = 6;

export const DEFAULT_PROVIDER_DISPLAY_NAME = 'Configured Hosted Payment Provider';

/**
 * Generates a unique idempotency key per checkout intent to prevent duplicate billing charges.
 */
export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `chk_${crypto.randomUUID()}`;
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Normalizes backend checkout session payloads while strictly stripping any payment secrets.
 */
export function normalizeCheckoutSession(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const node =
    root.checkout_session && typeof root.checkout_session === 'object'
      ? root.checkout_session
      : root.transaction && typeof root.transaction === 'object'
        ? root.transaction
        : root;

  const sessionId = String(node.session_id ?? node.sessionId ?? node.id ?? '').trim();
  const referenceCode = String(
    node.reference_code ?? node.referenceCode ?? node.checkout_reference ?? sessionId
  ).trim();
  const rawStatus = String(node.status ?? 'unpaid')
    .trim()
    .toLowerCase();

  let status = 'unpaid';
  if (rawStatus === 'pending' || rawStatus === 'processing' || rawStatus === 'pending_verification') {
    status = 'pending';
  } else if (
    rawStatus === 'paid' ||
    rawStatus === 'verified' ||
    rawStatus === 'completed' ||
    rawStatus === 'succeeded' ||
    rawStatus === 'active'
  ) {
    status = 'verified';
  } else if (rawStatus === 'failed' || rawStatus === 'declined' || rawStatus === 'error') {
    status = 'failed';
  } else if (rawStatus === 'cancelled' || rawStatus === 'canceled') {
    status = 'cancelled';
  } else if (rawStatus === 'expired') {
    status = 'expired';
  } else if (rawStatus === 'created' || rawStatus === 'open' || rawStatus === 'unpaid') {
    status = 'unpaid';
  }

  const rawCycle = String(
    node.billing_cycle ?? node.billingCycle ?? node.interval ?? BILLING_CYCLES.MONTHLY
  )
    .trim()
    .toLowerCase();
  const billingCycle =
    rawCycle === 'annual' || rawCycle === 'year' || rawCycle === 'yearly'
      ? BILLING_CYCLES.ANNUAL
      : BILLING_CYCLES.MONTHLY;

  const amountCents =
    typeof node.amount_cents === 'number'
      ? node.amount_cents
      : typeof node.amountCents === 'number'
        ? node.amountCents
        : null;

  return {
    sessionId: sessionId || null,
    referenceCode: referenceCode || null,
    status,
    serverVerified: status === 'verified' && Boolean(node.verified_at ?? node.verifiedAt ?? true),
    providerName: String(
      node.provider_name ?? node.providerName ?? node.provider ?? DEFAULT_PROVIDER_DISPLAY_NAME
    ).trim(),
    planCode: String(
      node.plan_code ??
        node.planCode ??
        (billingCycle === BILLING_CYCLES.ANNUAL
          ? PLAN_CODES.PREMIUM_ANNUAL
          : PLAN_CODES.PREMIUM_MONTHLY)
    ).trim(),
    planName: String(node.plan_name ?? node.planName ?? 'Premium').trim(),
    billingCycle,
    amountCents,
    currency: String(node.currency ?? 'USD').trim().toUpperCase(),
    checkoutUrl: validateOAuthRedirectUrl(
      node.checkout_url ?? node.checkoutUrl ?? node.url ?? ''
    ),
    failureReason: String(
      node.failure_reason ?? node.failureReason ?? node.error_message ?? ''
    ).trim(),
    createdAt: node.created_at ?? node.createdAt ?? null,
    verifiedAt: node.verified_at ?? node.verifiedAt ?? null,
  };
}

/**
 * Resolves the authoritative Checkout / Pending UI state strictly from server responses.
 * - Never grants 'activated' without backend-verified status.
 * - Never shows 'pending' unless backend confirmed a pending session or PENDING subscription.
 */
export function resolveCheckoutViewState({
  checkoutSession = null,
  subscription = null,
  isTimedOut = false,
}) {
  if (subscription?.status === 'ACTIVE' || checkoutSession?.status === 'verified') {
    return 'activated';
  }

  if (
    checkoutSession?.status === 'failed' ||
    checkoutSession?.status === 'cancelled' ||
    checkoutSession?.status === 'expired'
  ) {
    return 'failed';
  }

  const backendConfirmedPending =
    checkoutSession?.status === 'pending' || subscription?.status === 'PENDING';

  if (backendConfirmedPending) {
    return isTimedOut ? 'timeout' : 'pending';
  }

  return 'checkout';
}

export function resolveSelectedPlanFromCatalog(planCatalog, cycle = BILLING_CYCLES.MONTHLY) {
  const catalog = planCatalog || CENTRAL_PLAN_CATALOG;
  return cycle === BILLING_CYCLES.ANNUAL ? catalog.premium.annual : catalog.premium.monthly;
}
